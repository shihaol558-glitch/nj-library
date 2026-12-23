/* 浏览器内处理目录，支持从本地文件直接打开。索引、文件名和搜索词仅保留在内存中。 */
(() => {
  'use strict';

  const paperOrder = ['学生卷', '教师卷', '教师原卷', '参考答案', '参考范文', '听力文稿', '原卷', '听力音频', '使用说明'];
  const lessonOrder = ['学生讲义', '教师讲义', '学生作业', '教师作业', '课堂演示（PDF）', '双语词汇表', '双语词汇表答案'];
  const answers = new Set(['教师讲义', '教师作业', '双语词汇表答案', '教师卷', '教师原卷', '参考答案']);
  const restricted = new Set(['听力文稿', '参考范文']);
  const paperIndex = new WeakMap(), lessonIndex = new WeakMap();

  function check(condition, reason) {
    if (!condition) throw new Error('资料目录有误，请检查' + reason + '。');
  }

  function assetFor(role, raw, course, lesson) {
    const url = raw?.url;
    check(typeof url === 'string' && !/[\\:%?#\u0000-\u001f]/.test(url) &&
      url.split('/').every(part => part && part !== '.' && part !== '..'), '文件相对路径');
    const pathName = url.slice(url.lastIndexOf('/') + 1);
    const kind = pathName.slice(pathName.lastIndexOf('.') + 1).toLowerCase();
    check(/\.(pdf|docx|mp3)$/i.test(pathName), '文件格式');
    let name = pathName, hint = '';
    if (course?.id === 'amc8-advanced') {
      name = course.title + ' 第' + lesson.code + '讲 ' + lesson.title + ' - ' + name;
    } else if (course?.id === 'amc8-basic' && role === '课堂演示（PDF）') {
      name = course.title + ' ' + name;
    } else if (course?.id === 'pre-amc10' && lesson.id === 17 && role === '学生讲义' && raw.pages === 18) {
      hint = '本文件共 18 页，第 10–18 页与第 18 讲重复。只打印第 17 讲时，请选第 1–9 页。';
    }
    const badge = restricted.has(role) ? '教师用' : answers.has(role) ? '含答案' : '';
    return { ...raw, role, name, kind, teacher: !!badge, badge, hint };
  }

  function filesFor(files, order, course, lesson) {
    check(files && typeof files === 'object' && !Array.isArray(files), '文件列表');
    const roles = Object.keys(files);
    check(roles.length && roles.every(role => order.includes(role)), '资料类型');
    return Object.fromEntries(order.filter(role => roles.includes(role))
      .map(role => [role, assetFor(role, files[role], course, lesson)]));
  }

  const digits = '零一二三四五六七八九';
  function numberOf(text) {
    if (/^\d+$/.test(text)) return Number(text);
    const [tens, ones] = text.split('十');
    if (ones === undefined) return digits.indexOf(text);
    return (tens ? digits.indexOf(tens) : 1) * 10 + (ones ? digits.indexOf(ones) : 0);
  }

  function norm(text) {
    return String(text || '').normalize('NFKC').toLowerCase()
      .replace(/[\s_\-–—·&|()\/、]/g, '')
      .replace(/第([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])/g,
        (_, n) => '第' + numberOf(n));
  }

  function terms(query) {
    return String(query || '').trim().split(/\s+/).map(norm).filter(Boolean);
  }

  function buildPaper(raw) {
    const id = [raw.subject, raw.course, raw.module, raw.stage].filter(Boolean).join(' ');
    const files = filesFor(raw.files, paperOrder);
    const paper = { ...raw, id, files };
    const { course, group, module, stage, subject, topics, form, minutes, scope, aliases } = paper;
    check(course && subject && stage && files['学生卷'], '试卷名称和学生卷');
    const extra = module === 'S1' ? '统计学 概率 statistics' :
      module === 'M1' ? '力学 mechanics' : module?.startsWith('P') ? '纯数学 pure maths' : '';
    const fields = [id, group, scope, topics, form, minutes > 0 && minutes + '分钟', extra, aliases,
      stage.endsWith('阶段') && stage + '测试',
      course.includes('爱德思') && 'edexcel IAL', course.includes('基础') && '基础段',
      course.startsWith('Pre') && '预备段', ...Object.keys(files)];
    if (subject === '语言培训') {
      fields.push(group + stage, stage.replace(/阶段测(?!试)/g, '阶段测试'), files['学生卷'].name);
      if (files['听力音频']) fields.push('MP3 本地音频');
    }
    paperIndex.set(paper, fields.filter(Boolean).map(norm).join('\n'));
    return paper;
  }

  const examCodes = new Set(['ig', 'ib', 'as', 'a2', 'sl', 'hl', 'ap', 'cie']);
  function matchPaper(paper, query) {
    const index = paperIndex.get(paper);
    return terms(query).every(term => {
      // IG 不能命中 Higher，organic 不能命中 inorganic。
      if (examCodes.has(term)) return paper.course.toLowerCase().split(/\s+/).includes(term);
      if (term === 'organic') return /\borganic\b/i.test(paper.topics);
      return index.includes(term);
    });
  }

  const roleAliases = {
    教师作业: '参考答案 作业答案 作业解析 教师版作业 老师作业',
    双语词汇表: '单词表 英文词汇 课后词汇表',
    双语词汇表答案: '词汇答案 词汇自测答案 词汇表答案 词汇参考答案 Answer Key',
    '课堂演示（PDF）': '课件 双语演示 课堂展示 课堂课件 PPT',
    教师卷: '参考答案 解析 讲解'
  };

  function indexLesson(lesson) {
    const topic = ['第' + lesson.code + '讲', lesson.title, lesson.english,
      lesson.assessment && '专题复习与测评 试卷 Stage Test'].map(norm).join('\n');
    const files = Object.values(lesson.files).map(({ role, name }) =>
      [role, [lesson.title + role, role.replace('教师', '老师'), roleAliases[role], name].map(norm).join('\n')]);
    lessonIndex.set(lesson, { topic, files });
    return lesson;
  }

  // 先解析讲号再查标题和资料名。合讲中任意讲号均可单独检索。
  function matchLesson(lesson, query) {
    const { topic, files } = lessonIndex.get(lesson);
    const text = String(query || '').normalize('NFKC')
      .replace(/学生作业(?:教师|老师)版(?:本)?/g, '教师作业')
      .replace(/(?:第\s*)?(\d+)\s*[-–—&、]\s*(\d+)\s*(?:讲|课)?/g, ' 第$1讲 第$2讲 ')
      .replace(/(?:第\s*|lesson\s*)?(\d+|[一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])\s*[讲课](?!堂|件|后)/gi,
        (_, n) => ' 第' + numberOf(n) + '讲 ')
      .replace(/lesson\s+(\d+)/ig, '第$1讲');
    const fileTerms = [];
    for (const term of terms(text)) {
      const number = term.match(/^(?:第|lesson)?(\d+)(?:讲|课)?$/);
      if (number) {
        if (!lesson.numbers.includes(Number(number[1]))) return null;
      } else if (!topic.includes(term)) {
        fileTerms.push(term);
      }
    }
    if (!fileTerms.length) return [];
    const roles = files.filter(([, value]) => fileTerms.every(term => value.includes(term)))
      .map(([role]) => role);
    return roles.length ? roles : null;
  }

  function buildCourse(course, papers) {
    check(course.id && course.title && Array.isArray(course.lessons), '课程与讲次');
    const seen = new Set();
    const lessons = course.lessons.map(raw => {
      check(Array.isArray(raw.numbers) && raw.numbers.length && raw.title, '讲次标题');
      for (const n of raw.numbers) {
        check(Number.isSafeInteger(n) && n > 0 && !seen.has(n), '讲号重复或缺失');
        seen.add(n);
      }
      const code = raw.numbers.map(n => String(n).padStart(2, '0')).join('–');
      const lesson = { ...raw, id: raw.numbers[0], code, assessment: null };
      lesson.files = filesFor(raw.files, lessonOrder, course, lesson);
      return indexLesson(lesson);
    });
    if (course.id === 'pre-amc8') {
      // 复用试卷库，不另外复制或改名。没有配套试卷的简版目录不补空讲次。
      for (let i = 1; i <= 4; i++) {
        const id = i * 10, stage = '第' + digits[i] + '阶段';
        const assessment = papers.find(p => p.subject === '数学' && p.course === 'Pre-AMC8' && !p.module && p.stage === stage);
        if (!assessment || seen.has(id)) continue;
        const files = Object.fromEntries(['学生卷', '教师卷'].filter(role => assessment.files[role])
          .map(role => [role, assessment.files[role]]));
        lessons.push(indexLesson({ id, code: String(id), numbers: [id], title: stage + '测试',
          english: 'Practice and Review', assessment, files }));
      }
      lessons.sort((a, b) => a.id - b.id);
    }
    const fileCount = lessons.reduce((count, lesson) => count + Object.keys(lesson.files).length, 0);
    return { ...course, lessons, fileCount };
  }

  function build(data) {
    check(Array.isArray(data?.papers) && Array.isArray(data.courses), '试卷及教学资料索引');
    const papers = data.papers.map(buildPaper);
    const courses = data.courses.map(course => buildCourse(course, papers));
    check(new Set(papers.map(p => p.id)).size === papers.length, '重复的试卷');
    check(new Set(courses.map(c => c.id)).size === courses.length, '重复的课程');
    return { papers, courses };
  }

  window.Catalog = Object.freeze({ build, matchPaper, matchLesson });
})();
