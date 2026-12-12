import { marked } from 'marked';

function inline(tokens = []) {
  return tokens.map(token => {
    if (token.type === 'strong') return `*${inline(token.tokens)}*`;
    if (token.type === 'em') return `_${inline(token.tokens)}_`;
    if (token.type === 'del') return `~${inline(token.tokens)}~`;
    if (token.type === 'codespan') return `\`${token.text}\``;
    if (token.type === 'br') return '\n';
    if (token.type === 'link') return inline(token.tokens);
    if (token.type === 'html') return '';
    return token.tokens ? inline(token.tokens) : (token.text || '');
  }).join('').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

function blocks(tokens, depth = 0) {
  return tokens.map(token => {
    if (token.type === 'heading') return `*${inline(token.tokens).replace(/\*/g, '')}*`;
    if (token.type === 'paragraph' || token.type === 'text') return inline(token.tokens || [token]);
    if (token.type === 'list') return token.items.map((item, index) => {
      const prefix = token.ordered ? `${Number(token.start || 1) + index}.` : '•';
      return `${'  '.repeat(depth)}${prefix} ${blocks(item.tokens, depth + 1)}`;
    }).join('\n');
    if (token.type === 'blockquote') return blocks(token.tokens, depth).split('\n').map(line => line ? `> ${line}` : '').join('\n');
    if (token.type === 'code') return `\`\`\`\n${token.text}\n\`\`\``;
    if (token.type === 'table') return [token.header.map(cell => inline(cell.tokens)).join(' · '), ...token.rows.map(row => row.map(cell => inline(cell.tokens)).join(' · '))].join('\n');
    return '';
  }).filter(Boolean).join('\n\n');
}

export function analisisParaWhatsApp(markdown, fecha) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(fecha || '') ? fecha.split('-').reverse().join('/') : fecha;
  return `📋 *Auditoría de revisores*${date ? `\n📅 ${date}` : ''}\n\n${blocks(marked.lexer(markdown || ''))}`.trim();
}
