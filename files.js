/* 内置包、指定的发布站点及用户在浏览器中明确选取的目录。 */
(() => {
  'use strict';
  const types = new Map([
    ['pdf', 'application/pdf'],
    ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['mp3', 'audio/mpeg']
  ]);
  const paperRoles = new Set(['学生卷','教师卷','教师原卷','参考答案','参考范文','听力文稿','原卷','听力音频','使用说明']);
  const lessonRoles = new Set(['学生讲义','教师讲义','学生作业','教师作业','课堂演示（PDF）','双语词汇表','双语词汇表答案']);
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  const label = s => typeof s === 'string' && s.trim() !== '';
  const key = s => s.normalize('NFC');
  function check(ok, message = '资料索引格式不正确，请重新同步本机资料。') {
    if (!ok) throw new Error(message);
  }

  // URL、类型和教师/学生角色均由已检查的原索引确定。
  function inventory(data) {
    check(record(data) && Array.isArray(data.papers) && Array.isArray(data.courses));
    const items = new Map(), ids = new Set();
    function add(files, course) {
      check(record(files) && Object.keys(files).length);
      for (const [role, file] of Object.entries(files)) {
        check((course ? lessonRoles : paperRoles).has(role) && record(file) && label(file.url));
        const path = key(file.url), parts = path.split('/');
        const ext = path.split('.').pop().toLowerCase();
        check(parts.length >= 2 && parts.every(s => s && s !== '.' && s !== '..' && s === s.trim()) &&
          !/[%:?#\\\u0000-\u001f\u007f]/.test(path) && !/[\ud800-\udfff]/u.test(path) &&
          (course ? parts[0] === '教学资料' && parts[1] === course && parts.length >= 3
                  : parts[0] === '试卷'), '资料索引含无效路径。请使用完整的本机资料包。');
        check(types.has(ext) && (role === '听力音频') === (ext === 'mp3') &&
          (!course || ext === 'pdf') && Number.isSafeInteger(file.pages) &&
          (ext === 'pdf' ? file.pages > 0 : file.pages === 0));
        const prior = items.get(path);
        check(!prior || (prior.role === role && prior.pages === file.pages), '资料角色或页数冲突，请核对原件。');
        items.set(path, {role, pages:file.pages, ext});
      }
    }
    for (const p of data.papers) {
      check(record(p) && [p.subject,p.group,p.course,p.stage].every(label) && p.files?.['学生卷']);
      check([p.module,p.scope,p.topics,p.form,p.note,p.aliases].every(s => s == null || typeof s === 'string') &&
        [p.minutes,p.points].every(n => n == null || (Number.isSafeInteger(n) && n >= 0)) &&
        (!p.guide || (record(p.guide) && Object.values(p.guide).every(s => s == null || typeof s === 'string'))));
      add(p.files);
    }
    for (const c of data.courses) {
      check(record(c) && label(c.id) && !ids.has(c.id) && label(c.title) && Array.isArray(c.lessons));
      ids.add(c.id);
      const numbers = new Set();
      for (const l of c.lessons) {
        check(record(l) && label(l.title) && Array.isArray(l.numbers) && l.numbers.length &&
          (l.english == null || typeof l.english === 'string'));
        for (const n of l.numbers) {
          check(Number.isSafeInteger(n) && n > 0 && !numbers.has(n));
          numbers.add(n);
        }
        add(l.files, c.id);
      }
    }
    check(items.size, '这个资料库里还没有可用文件。');
    return items;
  }

  function source(data, items, mode, files) {
    const cache = new Map();
    let disposed = false;
    return {
      data, mode, count:items.size,
      url(asset) {
        check(!disposed && label(asset?.url), '资料已关闭，请重新打开。');
        const path = key(asset.url), item = items.get(path);
        check(item, '文件不在当前资料索引内。');
        if (!files) return './资料/' + path.split('/').map(encodeURIComponent).join('/');
        if (!cache.has(path)) {
          const file = files.get(path);
          const blob = file.slice(0, file.size, types.get(item.ext));
          cache.set(path, URL.createObjectURL(blob));
        }
        return cache.get(path);
      },
      dispose() {
        disposed = true;
        for (const url of cache.values()) URL.revokeObjectURL(url);
        cache.clear();
        files?.clear();
      }
    };
  }

  function bundled(data) {
    const {protocol,hostname} = window.location;
    const loopback = ['localhost','127.0.0.1','[::1]'].includes(hostname);
    check(protocol === 'file:' ? !hostname || loopback : loopback && ['http:','https:'].includes(protocol),
      '网页端请手动选择本机资料文件夹。');
    return source(data, inventory(data), 'bundled');
  }

  function published(data) {
    const {origin, pathname} = window.location;
    const official = origin === 'https://shihaol558-glitch.github.io' && ['/nj-library/','/nj-library/index.html'].includes(pathname);
    const preview = /^http:\/\/127\.0\.0\.1:\d+$/.test(origin) && pathname === '/';
    check(official || preview, '请从指定的资料库网址打开网页版。');
    return source(data, inventory(data), 'published');
  }

  async function read(file) {
    check(file.size > 0 && file.size <= 8 * 1024 * 1024);
    try { return JSON.parse((await file.text()).replace(/^\uFEFF/, '')); }
    catch { throw new Error('无法读取资料索引，请检查文件是否完整。'); }
  }

  // 只读取被引用文件的文件头，避免把整个资料库载入内存。
  async function verifyHeader(file, ext) {
    let bytes;
    try { bytes = new Uint8Array(await file.slice(0,5).arrayBuffer()); }
    catch { throw new Error('部分资料无法读取，请确认文件已下载到本机。'); }
    const head = String.fromCharCode(...bytes);
    check(ext === 'pdf' ? head === '%PDF-' : ext === 'docx' ? head.startsWith('PK\x03\x04') :
      head.startsWith('ID3') || (bytes[0] === 255 && (bytes[1] & 224) === 224),
      '文件类型与索引不一致，请重新同步本机资料。');
  }

  async function pick(fileList) {
    const files = new Map();
    const tip = '请选择解压后的「资料」文件夹，里面应有馆藏.json、试卷和教学资料。';
    let root;
    for (const file of fileList || []) {
      const [folder, ...parts] = key(file.webkitRelativePath || '').split('/');
      check(folder && parts.length && (!root || root === folder), tip);
      root = folder;
      const path = parts.join('/');
      if (!['馆藏.json','library.json','courses.json'].includes(path) &&
          !['试卷','教学资料'].includes(parts[0])) continue;
      check(!files.has(path), '文件夹中存在重名文件，请检查后重新选择。');
      files.set(path, file);
    }
    const manifest = files.get('馆藏.json');
    check(manifest || (files.has('library.json') && files.has('courses.json')), tip);
    const data = manifest ? await read(manifest) :
      {papers:await read(files.get('library.json')), courses:await read(files.get('courses.json'))};
    const items = inventory(data), used = new Map();
    for (const path of items.keys()) {
      if (files.get(path)?.size > 0) used.set(path, files.get(path));
    }
    check(used.size === items.size, '缺少 ' + (items.size - used.size) + ' 份资料，请完整解压后再选择。');
    const entries = Array.from(items);
    for (let i = 0; i < entries.length; i += 16) {
      await Promise.all(entries.slice(i,i+16).map(([path, item]) => verifyHeader(used.get(path),item.ext)));
    }
    return source(data, items, 'folder', used);
  }

  window.ShelfFiles = Object.freeze({bundled, published, pick});
})();
