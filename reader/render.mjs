// PDF.js 6.5.438，供静态网站使用。仅绘制画布，不执行 PDF 脚本或创建外链。
import { getDocument, GlobalWorkerOptions } from './pdf.min.mjs';

const local = path => new URL(path, import.meta.url).href;
GlobalWorkerOptions.workerSrc = local('pdf.worker.min.mjs');
let current = null;

function open(url) {
  const loading = getDocument({
    url,
    cMapUrl: local('cmaps/'),
    cMapPacked: true,
    standardFontDataUrl: local('standard_fonts/'),
    iccUrl: local('iccs/'),
    wasmUrl: local('wasm/'),
    enableXfa: false,
    disableWorkerRendering: true,
    useWorkerFetch: true,
    rangeChunkSize: 262144
  });
  return { url, loading, task: null, revision: 0 };
}

// 保持翻页时的同一份文档。切换资料或关闭预览时立即终止绘制、释放工作线程。
export function close() {
  const old = current;
  current = null;
  if (!old) return Promise.resolve();
  old.task?.cancel();
  return old.loading.destroy().catch(() => {});
}

// 返回实际页数。快速连点造成的过期请求以 AbortError 结束，不应触发错误提示。
export async function render(url, number, canvas) {
  const file = new URL(url, document.baseURI);
  if (!['https:', 'http:'].includes(file.protocol) || file.origin !== location.origin ||
      file.username || file.password || !file.pathname.toLowerCase().endsWith('.pdf')) {
    throw new Error('仅可预览本站 PDF。');
  }
  if (!Number.isSafeInteger(number) || number < 1) throw new RangeError('页码无效。');
  file.hash = '';
  if (current?.url !== file.href) {
    close();
    current = open(file.href);
  }
  const state = current;
  const revision = ++state.revision;
  const stale = () => state !== current || state.revision !== revision;
  const aborted = () => new DOMException('预览已切换。', 'AbortError');
  state.task?.cancel();
  state.task = null;
  let page;
  try {
    const doc = await state.loading.promise;
    if (stale()) throw aborted();
    if (number > doc.numPages) throw new RangeError('页码超出文档范围。');
    page = await doc.getPage(number);
    if (stale()) throw aborted();
    const bounds = page.getViewport({ scale: 1 });
    const scale = 1800 / Math.max(bounds.width, bounds.height);
    if (!Number.isFinite(scale) || scale <= 0) throw new Error('页面尺寸无效。');
    const viewport = page.getViewport({ scale });
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    state.task = page.render({ canvas, viewport, background: '#fff' });
    await state.task.promise;
    if (stale()) throw aborted();
    return doc.numPages;
  } catch (error) {
    if (stale()) throw aborted();
    // 加载失败的任务不能被下次重试沿用。
    if (!page && !(error instanceof RangeError)) close();
    throw error;
  } finally {
    if (!stale()) {
      state.task = null;
      page?.cleanup();
    }
  }
}
