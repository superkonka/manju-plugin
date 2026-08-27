import { submitTask, pollTask, downloadFile } from '/Users/konka/.dsh/skills/klingai/scripts/shared/task.mjs'
import { getTokenOrExit, readMediaAsValue, readOmniVideoRefUrl } from '/Users/konka/.dsh/skills/klingai/scripts/shared/args.mjs'
import { klingGet } from '/Users/konka/.dsh/skills/klingai/scripts/shared/client.mjs'
import { join } from 'node:path'

const API_IMG = '/v1/images/generations'
const API_IMG_OMNI = '/v1/images/omni-image'
const API_VID_OMNI = '/v1/videos/omni-video'
const API_MOTION = '/v1/videos/motion-control'
const API_ELEM = '/v1/general/advanced-custom-elements'
const API_COSTS = '/account/costs'

function collectImageUrls(r) {
  const urls = []
  const app = function(list) { if (Array.isArray(list)) list.forEach(function(item) { if (item && item.url) urls.push(item.url) }) }
  app(r.images); app(r.series_images)
  if (urls.length === 0 && r.url) urls.push(r.url)
  return urls
}

async function main() {
  const req = JSON.parse(Buffer.from(process.argv[2], 'base64').toString('utf8'))
  const token = await getTokenOrExit()
  if (req.op === 'image') {
    const api = (req.model === 'kling-v3-omni' || req.model === 'kling-image-o1') ? API_IMG_OMNI : API_IMG
    const payload = { model_name: req.model || (api === API_IMG_OMNI ? "kling-v3-omni" : "kling-v3"), prompt: req.prompt, callback_url: "" }
    if (api === API_IMG_OMNI) {
      payload.resolution = String(req.resolution || '2k').toLowerCase()
      payload.aspect_ratio = String(req.aspectRatio || 'auto').toLowerCase()
      payload.result_type = 'single'
      payload.n = 1
      if (req.elementIds && req.elementIds.length) payload.element_list = req.elementIds.map(function(id) { return { element_id: String(id) } })
    } else {
      payload.n = 1
      payload.aspect_ratio = req.aspectRatio || '16:9'
      payload.resolution = req.resolution || '1k'
    }
    const task = await submitTask(api, payload, token)
    const data = await pollTask(api, task.taskId, { token })
    const urls = collectImageUrls((data && data.task_result) || {})
    if (urls.length === 0) throw new Error('task succeeded but no image urls')
    const paths = []
    for (let i = 0; i < urls.length; i++) {
      const out = join(req.outputDir, urls.length === 1 ? task.taskId + ".png" : task.taskId + "_" + i + ".png")
      await downloadFile(urls[i], out)
      paths.push(out)
    }
    console.log(JSON.stringify({ taskId: task.taskId, urls: urls, paths: paths }))
    return
  }
  if (req.op === 'video') {
    const payload = { model_name: req.model || 'kling-v3-omni', prompt: String(req.prompt || 'subtle cinematic motion'), callback_url: '', duration: String(req.duration || 5), multi_shot: false }
    if (req.aspectRatio) payload.aspect_ratio = req.aspectRatio
    if (req.enableAudio === true) payload.enable_audio = true
    if (req.elementIds && req.elementIds.length) payload.element_list = req.elementIds.map(function(id) { return { element_id: String(id) } })
    const imageValue = await readMediaAsValue(req.image)
    payload.image_list = [{ image_url: imageValue, type: 'first_frame' }]
    const task = await submitTask(API_VID_OMNI, payload, token)
    const data = await pollTask(API_VID_OMNI, task.taskId, { token })
    const videos = (data && data.task_result && data.task_result.videos) || []
    const url = videos[0] && videos[0].url
    if (!url) throw new Error('task succeeded but no video url')
    const out = join(req.outputDir, task.taskId + '.mp4')
    await downloadFile(url, out)
    console.log(JSON.stringify({ taskId: task.taskId, url: url, path: out }))
    return
  }
  if (req.op === 'motion-control') {
    const payload = { model_name: req.model || 'kling-v3', prompt: String(req.prompt || ''), callback_url: '', image_url: await readMediaAsValue(req.image), video_url: readOmniVideoRefUrl(req.videoUrl), character_orientation: req.characterOrientation || 'video', mode: req.mode || 'std' }
    payload.keep_original_sound = req.keepOriginalSound === 'yes' ? 'yes' : 'no'
    if (req.elementIds && req.elementIds.length) payload.element_list = req.elementIds.slice(0, 1).map(function(id) { return { element_id: String(id) } })
    const task = await submitTask(API_MOTION, payload, token)
    const data = await pollTask(API_MOTION, task.taskId, { token })
    const videos = (data && data.task_result && data.task_result.videos) || []
    const url = videos[0] && videos[0].url
    if (!url) throw new Error('motion control returned no video url')
    const out = join(req.outputDir, task.taskId + '.mp4')
    await downloadFile(url, out)
    console.log(JSON.stringify({ taskId: task.taskId, url: url, path: out }))
    return
  }
  if (req.op === 'element-create') {
    const payload = { element_name: req.name, element_description: req.description, reference_type: 'image_refer', callback_url: '' }
    payload.element_image_list = { frontal_image: await readMediaAsValue(req.frontalImage) }
    const task = await submitTask(API_ELEM, payload, token)
    const data = await pollTask(API_ELEM, task.taskId, { token })
    const el = ((data && data.task_result && data.task_result.elements) || [])[0]
    console.log(JSON.stringify({ taskId: task.taskId, element_id: el ? el.element_id : null }))
    return
  }
  if (req.op === 'quota') {
    const end = Date.now(); const start = end - 30 * 86400000
    const data = await klingGet(API_COSTS + '?start_time=' + start + '&end_time=' + end, token, { contentType: 'application/json' })
    const packs = ((data && data.resource_pack_subscribe_infos) || []).map(function(p) { return { name: p.resource_pack_name, remaining: Number(p.remaining_quantity) || 0 } })
    const remaining = packs.reduce(function(a, p) { return a + p.remaining }, 0)
    console.log(JSON.stringify({ remaining: remaining, packs: packs }))
    return
  }
  throw new Error('unknown op ' + req.op)
}

main().catch(function(err) { console.error("HELPER_ERROR: " + (err && err.message || err)); process.exit(1) })
