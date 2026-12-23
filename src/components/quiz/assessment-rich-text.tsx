'use client';

import { useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import { cn } from '@/lib/utils';

/** Render rich assessment text without exposing learners or graders to untrusted HTML. */
export function AssessmentRichText({ value, className }: { value: string; className?: string }) {
  const [sanitized, setSanitized] = useState<{ source: string; html: string } | null>(null);
  const isHtml = /<\/?(?:p|br|strong|b|em|i|u|s|ul|ol|li|blockquote|code|pre|a|h[1-6]|hr|span|table|tbody|thead|tr|td|th)\b/i.test(value);

  useEffect(() => {
    if (!isHtml) return;
    DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
      if (data.attrName !== 'style') return;
      const safeStyles = data.attrValue.split(';').map((item) => item.trim()).filter((item) => {
        const [property, rawValue] = item.split(':').map((part) => part.trim().toLowerCase());
        if (!rawValue) return false;
        if (property === 'text-align') return /^(left|right|center|justify)$/.test(rawValue);
        if (property === 'font-size') {
          const match = /^(\d{1,2})px$/.exec(rawValue);
          return Boolean(match && Number(match[1]) >= 8 && Number(match[1]) <= 96);
        }
        if (property === 'color' || property === 'background-color') return /^(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/.test(rawValue);
        return false;
      });
      data.attrValue = safeStyles.join('; ');
      data.keepAttr = safeStyles.length > 0;
    });
    try {
      setSanitized({
        source: value,
        html: DOMPurify.sanitize(value, {
          ALLOWED_TAGS: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'span', 'table', 'thead', 'tbody', 'tr', 'td', 'th'],
          ALLOWED_ATTR: ['href', 'rel', 'style', 'colspan', 'rowspan'],
        }),
      });
    } finally {
      DOMPurify.removeHook('uponSanitizeAttribute');
    }
  }, [value, isHtml]);

  const styles = cn('break-words text-sm leading-relaxed [&_p]:my-1 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_pre]:overflow-x-auto [&_h1]:text-xl [&_h2]:text-lg [&_h3]:text-base [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_table]:my-3 [&_table]:border-collapse [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:p-2', className);
  if (!isHtml) return <div className={cn(styles, 'whitespace-pre-wrap')}>{value}</div>;
  if (sanitized?.source !== value) return <div className={styles} aria-busy="true" />;
  return <div className={styles} dangerouslySetInnerHTML={{ __html: sanitized.html }} />;
}
