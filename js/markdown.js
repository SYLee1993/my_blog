/* 경량 마크다운 파서 (외부 의존성 없음) */
(function (global) {
  'use strict';

  var baseUrl = '';

  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function plain(s) {
    return s
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[`*_~]/g, '')
      .trim();
  }

  function slugify(s) {
    var t = s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .trim()
      .replace(/\s+/g, '-');
    return t || 'section';
  }

  // 위험한 스킴(javascript: 등) 차단
  function safeUrl(u) {
    u = u.trim();
    if (/^[a-z][a-z0-9+.-]*:/i.test(u) && !/^(https?|mailto):/i.test(u)) return '#';
    return u;
  }

  function resolveImg(u) {
    u = safeUrl(u);
    if (/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(u)) return u;
    return baseUrl + u;
  }

  function fmt(t) {
    return t
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/__(.+?)__/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*(?!\s)(.+?)(?<!\s)\*(?!\*)/g, '$1<em>$2</em>')
      .replace(/(^|[^\w_])_(?!\s)(.+?)(?<!\s)_(?![\w_])/g, '$1<em>$2</em>')
      .replace(/~~(.+?)~~/g, '<del>$1</del>');
  }

  function inline(src) {
    var stash = [];
    function put(h) {
      stash.push(h);
      return '\u0000' + (stash.length - 1) + '\u0000';
    }
    var t = src.replace(/`([^`]+)`/g, function (m, c) {
      return put('<code>' + esc(c) + '</code>');
    });
    t = esc(t);
    t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;(.*?)&quot;)?\)/g, function (m, alt, u, title) {
      return put('<img src="' + resolveImg(u) + '" alt="' + alt + '"' + (title ? ' title="' + title + '"' : '') + ' loading="lazy">');
    });
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;.*?&quot;)?\)/g, function (m, txt, u) {
      var ext = /^https?:/i.test(u);
      return put('<a href="' + safeUrl(u) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + fmt(txt) + '</a>');
    });
    t = fmt(t);
    var prev;
    do {
      prev = t;
      t = t.replace(/\u0000(\d+)\u0000/g, function (m, i) { return stash[i]; });
    } while (t !== prev);
    return t;
  }

  var RE_LIST = /^(\s*)([-*+]|\d+\.)\s+(.*)$/;
  var RE_HR = /^\s*([-*_])(\s*\1){2,}\s*$/;
  var RE_SEP = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

  function splitRow(line) {
    var s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
    return s.split(/(?<!\\)\|/).map(function (c) { return c.trim().replace(/\\\|/g, '|'); });
  }

  function isBlockStart(line, next) {
    return /^\s*(```|~~~)/.test(line) ||
      /^#{1,6}\s+/.test(line) ||
      /^\s*>/.test(line) ||
      RE_HR.test(line) ||
      RE_LIST.test(line) ||
      (line.indexOf('|') !== -1 && next !== undefined && RE_SEP.test(next) && next.indexOf('-') !== -1);
  }

  function parseList(lines, start) {
    var first = lines[start].match(RE_LIST);
    var base = first[1].length;
    var ordered = /\d/.test(first[2]);
    var items = [];
    var i = start;
    while (i < lines.length) {
      var m = lines[i].match(RE_LIST);
      if (!m || RE_HR.test(lines[i]) || m[1].length < base) break;
      if (m[1].length > base && items.length) {
        var sub = parseList(lines, i);
        items[items.length - 1].sub += sub.html;
        i = sub.next;
        continue;
      }
      if (/\d/.test(m[2]) !== ordered) break;
      var content = m[3];
      var task = null;
      var tm = content.match(/^\[([ xX])\]\s+(.*)$/);
      if (tm) { task = tm[1] !== ' '; content = tm[2]; }
      items.push({ content: content, task: task, sub: '' });
      i++;
    }
    var tag = ordered ? 'ol' : 'ul';
    var html = '<' + tag + '>' + items.map(function (it) {
      var box = it.task === null ? '' :
        '<input type="checkbox" disabled' + (it.task ? ' checked' : '') + '> ';
      return '<li' + (it.task === null ? '' : ' class="task"') + '>' + box + inline(it.content) + it.sub + '</li>';
    }).join('') + '</' + tag + '>';
    return { html: html, next: i };
  }

  function render(md, opts) {
    baseUrl = (opts && opts.baseUrl) || '';
    var headings = [];
    var used = {};

    function blocks(lines) {
      var out = '';
      var i = 0;
      while (i < lines.length) {
        var line = lines[i];
        if (!line.trim()) { i++; continue; }
        var m;

        // 코드 블록
        if ((m = line.match(/^\s*(```|~~~)\s*([\w+-]*)/))) {
          var fence = m[1], lang = m[2], buf = [];
          i++;
          while (i < lines.length && lines[i].trim().indexOf(fence) !== 0) { buf.push(lines[i]); i++; }
          i++;
          out += '<pre><code' + (lang ? ' class="language-' + esc(lang) + '"' : '') + '>' + esc(buf.join('\n')) + '</code></pre>';
          continue;
        }

        // 제목
        if ((m = line.match(/^(#{1,6})\s+(.+?)\s*$/))) {
          var level = m[1].length;
          var raw = m[2].replace(/\s+#+$/, '');
          var text = plain(raw);
          var id = slugify(text);
          if (used[id] !== undefined) { used[id]++; id += '-' + used[id]; } else { used[id] = 0; }
          headings.push({ level: level, text: text, id: id });
          out += '<h' + level + ' id="' + esc(id) + '">' + inline(raw) + '</h' + level + '>';
          i++;
          continue;
        }

        // 수평선
        if (RE_HR.test(line)) { out += '<hr>'; i++; continue; }

        // 인용문
        if (/^\s*>/.test(line)) {
          var q = [];
          while (i < lines.length && /^\s*>/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, '')); i++; }
          out += '<blockquote>' + blocks(q) + '</blockquote>';
          continue;
        }

        // 목록
        if (RE_LIST.test(line)) {
          var r = parseList(lines, i);
          out += r.html;
          i = r.next;
          continue;
        }

        // 표
        if (line.indexOf('|') !== -1 && i + 1 < lines.length && RE_SEP.test(lines[i + 1]) && lines[i + 1].indexOf('-') !== -1) {
          var head = splitRow(line);
          var aligns = splitRow(lines[i + 1]).map(function (c) {
            var l = c.charAt(0) === ':', rr = c.charAt(c.length - 1) === ':';
            return l && rr ? 'center' : rr ? 'right' : l ? 'left' : '';
          });
          i += 2;
          var rows = [];
          while (i < lines.length && lines[i].trim() && lines[i].indexOf('|') !== -1) { rows.push(splitRow(lines[i])); i++; }
          var cell = function (tag, c, k) {
            return '<' + tag + (aligns[k] ? ' style="text-align:' + aligns[k] + '"' : '') + '>' + inline(c) + '</' + tag + '>';
          };
          out += '<div class="table-wrap"><table><thead><tr>' + head.map(function (c, k) { return cell('th', c, k); }).join('') +
            '</tr></thead><tbody>' + rows.map(function (row) {
              return '<tr>' + head.map(function (_, k) { return cell('td', row[k] || '', k); }).join('') + '</tr>';
            }).join('') + '</tbody></table></div>';
          continue;
        }

        // 문단
        var para = [line];
        i++;
        while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i], lines[i + 1])) { para.push(lines[i]); i++; }
        out += '<p>' + inline(para.join('\n')) + '</p>';
      }
      return out;
    }

    var parsed = parseFrontMatter(md);
    var html = blocks(parsed.body.split('\n'));
    return { html: html, headings: headings, meta: parsed.meta };
  }

  function parseFrontMatter(src) {
    src = src.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    var m = src.match(/^---\n([\s\S]*?)\n---\n?/);
    if (!m) return { meta: {}, body: src };
    var meta = {};
    m[1].split('\n').forEach(function (l) {
      var kv = l.match(/^([\w-]+)\s*:\s*(.*)$/);
      if (!kv) return;
      var v = kv[2].trim();
      if (/^\[.*\]$/.test(v)) {
        v = v.slice(1, -1).split(',').map(function (x) { return x.trim().replace(/^["']|["']$/g, ''); }).filter(Boolean);
      } else {
        v = v.replace(/^["']|["']$/g, '');
      }
      meta[kv[1]] = v;
    });
    return { meta: meta, body: src.slice(m[0].length) };
  }

  global.Markdown = { parse: render, escapeHtml: esc };
})(window);
