'use client';

import React, { useRef, useState } from 'react';
import {
  Bold,
  Code2,
  Columns2,
  Edit3,
  Eye,
  Heading1,
  Heading2,
  Heading3,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
} from 'lucide-react';
import MarkdownRenderer, { sanitizeMarkdownUrl } from '../../common/MarkdownRenderer';
import { normalizePageBody } from '../../../lib/pageBody';

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  maxLength?: number;
  placeholder?: string;
  /** Adds a code block button to the toolbar. */
  codeBlock?: boolean;
  /** Previews the Markdown exactly as written, without the clean-up the /pages route applies. */
  rawPreview?: boolean;
}

const DEFAULT_PLACEHOLDER = 'Write page content in Markdown...\n\n## Where we ship\n\nWe ship authentic Bihari foods across all 50 US states.';

type EditorTab = 'edit' | 'split' | 'preview';

export default function MarkdownEditor({
  value,
  onChange,
  disabled = false,
  maxLength = 200000,
  placeholder = DEFAULT_PLACEHOLDER,
  codeBlock = false,
  rawPreview = false,
}: MarkdownEditorProps) {
  const [tab, setTab] = useState<EditorTab>('edit');
  const [popover, setPopover] = useState<'link' | 'image' | null>(null);
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkError, setLinkError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const insertAroundSelection = (
    prefix: string,
    suffix: string,
    placeholder: string,
  ) => {
    const el = textareaRef.current;
    if (!el || disabled) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    const next = `${value.slice(0, start)}${prefix}${selected}${suffix}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  };

  const insertLinePrefix = (prefix: string, placeholder: string) => {
    const el = textareaRef.current;
    if (!el || disabled) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const selected = value.slice(start, end);

    if (selected && selected.includes('\n')) {
      const prefixed = selected
        .split('\n')
        .map((line, i) =>
          prefix === '1. '
            ? `${i + 1}. ${line.replace(/^\d+\.\s+/, '')}`
            : `${prefix}${line}`,
        )
        .join('\n');
      const next = `${value.slice(0, start)}${prefixed}${value.slice(end)}`;
      onChange(next);
      return;
    }

    const existingBefore = value.slice(lineStart, start);
    const insertion = selected || placeholder;
    const needsNewline = existingBefore.length > 0 && !existingBefore.endsWith('\n');
    const lead = needsNewline ? '\n' : '';
    const next = `${value.slice(0, start)}${lead}${prefix}${insertion}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + lead.length + prefix.length;
      el.setSelectionRange(pos, pos + insertion.length);
    });
  };

  const insertDivider = () => {
    const el = textareaRef.current;
    if (!el || disabled) return;
    const pos = el.selectionStart ?? value.length;
    const before = value.slice(0, pos);
    const after = value.slice(pos);
    const lead = before.length === 0 || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
    const trail = after.startsWith('\n\n') ? '' : '\n\n';
    const snippet = `${lead}---${trail}`;
    onChange(`${before}${snippet}${after}`);
    requestAnimationFrame(() => {
      el.focus();
      const nextPos = pos + snippet.length;
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  const insertCodeBlock = () => {
    const el = textareaRef.current;
    if (!el || disabled) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    // Fences must sit on their own lines.
    const lead = start === 0 || value[start - 1] === '\n' ? '' : '\n';
    const trail = end === value.length || value[end] === '\n' ? '' : '\n';
    insertAroundSelection(`${lead}\`\`\`\n`, `\n\`\`\`${trail}`, 'code');
  };

  const handleInsert = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = sanitizeMarkdownUrl(linkUrl);
    if (popover === 'image') {
      // The storefront renderer only shows http(s) and site-relative images.
      if (!cleanUrl || !/^(https?:\/\/|\/)/.test(cleanUrl)) {
        setLinkError('Please enter an http(s) or site-relative (/) image URL.');
        return;
      }
      const alt = linkText.trim().replace(/[[\]]/g, '') || 'Image';
      insertAroundSelection('![', `](${cleanUrl})`, alt);
    } else {
      if (!cleanUrl) {
        setLinkError('Please enter a valid http(s), mailto, tel, or relative (/) URL.');
        return;
      }
      insertAroundSelection('[', `](${cleanUrl})`, linkText.trim() || cleanUrl);
    }
    setPopover(null);
    setLinkText('');
    setLinkUrl('https://');
    setLinkError('');
  };

  const openPopover = (mode: 'link' | 'image') => {
    const el = textareaRef.current;
    const selected =
      el && el.selectionStart !== el.selectionEnd
        ? value.slice(el.selectionStart, el.selectionEnd)
        : '';
    setLinkText(selected);
    setLinkUrl('https://');
    setLinkError('');
    setPopover((prev) => (prev === mode ? null : mode));
  };

  const showEditor = tab === 'edit' || tab === 'split';
  const showPreview = tab === 'preview' || tab === 'split';

  return (
    <div className="md-editor-shell">
      <div className="md-editor-bar">
        <div className="md-toolbar" role="toolbar" aria-label="Markdown formatting">
          <button
            type="button"
            className="md-tool-btn"
            disabled={disabled || !showEditor}
            onClick={() => insertLinePrefix('# ', 'Heading 1')}
            title="Heading 1"
          >
            <Heading1 size={15} />
          </button>
          <button
            type="button"
            className="md-tool-btn"
            disabled={disabled || !showEditor}
            onClick={() => insertLinePrefix('## ', 'Heading 2')}
            title="Heading 2"
          >
            <Heading2 size={15} />
          </button>
          <button
            type="button"
            className="md-tool-btn"
            disabled={disabled || !showEditor}
            onClick={() => insertLinePrefix('### ', 'Heading 3')}
            title="Heading 3"
          >
            <Heading3 size={15} />
          </button>
          <span className="md-tool-sep" />
          <button
            type="button"
            className="md-tool-btn"
            disabled={disabled || !showEditor}
            onClick={() => insertAroundSelection('**', '**', 'bold text')}
            title="Bold"
          >
            <Bold size={15} />
          </button>
          <button
            type="button"
            className="md-tool-btn"
            disabled={disabled || !showEditor}
            onClick={() => insertAroundSelection('*', '*', 'italic text')}
            title="Italic"
          >
            <Italic size={15} />
          </button>
          <span className="md-tool-sep" />
          <button
            type="button"
            className="md-tool-btn"
            disabled={disabled || !showEditor}
            onClick={() => insertLinePrefix('- ', 'List item')}
            title="Bullet list"
          >
            <List size={15} />
          </button>
          <button
            type="button"
            className="md-tool-btn"
            disabled={disabled || !showEditor}
            onClick={() => insertLinePrefix('1. ', 'List item')}
            title="Numbered list"
          >
            <ListOrdered size={15} />
          </button>
          <button
            type="button"
            className="md-tool-btn"
            disabled={disabled || !showEditor}
            onClick={() => insertLinePrefix('> ', 'Quote')}
            title="Blockquote"
          >
            <Quote size={15} />
          </button>
          {codeBlock && (
            <button
              type="button"
              className="md-tool-btn"
              disabled={disabled || !showEditor}
              onClick={insertCodeBlock}
              title="Code block"
            >
              <Code2 size={15} />
            </button>
          )}
          <button
            type="button"
            className="md-tool-btn"
            disabled={disabled || !showEditor}
            onClick={() => openPopover('link')}
            title="Insert link"
          >
            <Link2 size={15} />
          </button>
          <button
            type="button"
            className="md-tool-btn"
            disabled={disabled || !showEditor}
            onClick={() => openPopover('image')}
            title="Insert image (paste a URL, e.g. from the Media library)"
          >
            <ImageIcon size={15} />
          </button>
          <button
            type="button"
            className="md-tool-btn"
            disabled={disabled || !showEditor}
            onClick={insertDivider}
            title="Horizontal divider"
          >
            <Minus size={15} />
          </button>
        </div>

        <div className="md-view-tabs" role="tablist" aria-label="Editor view mode">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'edit'}
            className={tab === 'edit' ? 'active' : undefined}
            onClick={() => setTab('edit')}
          >
            <Edit3 size={13} /> Edit
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'split'}
            className={`md-split-tab ${tab === 'split' ? 'active' : ''}`}
            onClick={() => setTab('split')}
          >
            <Columns2 size={13} /> Split
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'preview'}
            className={tab === 'preview' ? 'active' : undefined}
            onClick={() => setTab('preview')}
          >
            <Eye size={13} /> Preview
          </button>
        </div>
      </div>

      {popover && showEditor && (
        <form className="md-link-popover" onSubmit={handleInsert}>
          <input
            type="text"
            placeholder={popover === 'image' ? 'Alt text (describes the image)' : 'Link label (e.g. Contact Support)'}
            aria-label={popover === 'image' ? 'Image alt text' : 'Link label'}
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
          />
          <input
            type="text"
            placeholder={popover === 'image' ? 'https://.../image.jpg' : 'https://... or /shop'}
            aria-label={popover === 'image' ? 'Image URL' : 'Link URL'}
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              setLinkError('');
            }}
            required
          />
          <button type="submit" className="btn primary small">
            {popover === 'image' ? 'Insert image' : 'Insert link'}
          </button>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => setPopover(null)}
          >
            Cancel
          </button>
          {linkError && (
            <div style={{ width: '100%', fontSize: 12, color: '#b42318' }}>
              {linkError}
            </div>
          )}
        </form>
      )}

      <div className={`md-panes ${tab === 'split' ? 'is-split' : ''}`}>
        {showEditor && (
          <textarea
            ref={textareaRef}
            className="md-textarea"
            value={value}
            disabled={disabled}
            maxLength={maxLength}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            aria-label="Markdown content editor"
          />
        )}

        {showPreview && (
          <div className="md-preview-pane" aria-label="Markdown live preview">
            {value.trim() ? (
              <MarkdownRenderer content={rawPreview ? value : normalizePageBody(value)} />
            ) : (
              <p className="muted" style={{ margin: 0 }}>
                Nothing to preview yet. Start writing Markdown to see a live preview.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="md-editor-foot">
        <span>Markdown supported · Raw HTML is disabled for security</span>
        <span>
          {value.length.toLocaleString()} / {maxLength.toLocaleString()} characters
        </span>
      </div>
    </div>
  );
}
