import React, { useState, useRef, useEffect, useCallback } from 'react';

function App() {
  const textareaRef = useRef(null);
  const [content, setContent] = useState('');
  const undoStackRef = useRef(['']);
  const redoStackRef = useRef([]);
  const [logs, setLogs] = useState([]);
  const highlightCountRef = useRef(0);
  const debouncedTimerRef = useRef(null);
  const chordStateRef = useRef({ active: false, timer: null });

  // expose functions
  useEffect(() => {
    window.getEditorState = () => ({
      content,
      historySize: undoStackRef.current.length
    });
    window.getHighlightCallCount = () => highlightCountRef.current;
  }, [content]);

  const logEvent = (type, e) => {
    const text = `${type} key=${e.key} code=${e.code} ctrl=${e.ctrlKey} meta=${e.metaKey} shift=${e.shiftKey}`;
    setLogs((prev) => [...prev, text]);
  };

  const logRef = useRef(null);
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logs]);

  const logAction = (message) => {
    setLogs((prev) => [...prev, `Action: ${message}`]);
  };

  const pushHistory = (prevContent) => {
    undoStackRef.current.push(prevContent);
    // clear redo
    redoStackRef.current = [];
  };

  const applyHistory = (newContent) => {
    setContent(newContent);
    // update textarea value manually if necessary
    if (textareaRef.current) textareaRef.current.value = newContent;
  };

  const undo = () => {
    if (undoStackRef.current.length > 1) {
      const current = undoStackRef.current.pop();
      redoStackRef.current.push(current);
      const prev = undoStackRef.current[undoStackRef.current.length - 1];
      applyHistory(prev);
    }
  };

  const redo = () => {
    if (redoStackRef.current.length > 0) {
      const next = redoStackRef.current.pop();
      undoStackRef.current.push(next);
      applyHistory(next);
    }
  };

  const performHighlight = useCallback(() => {
    highlightCountRef.current += 1;
  }, []);

  const debouncedHighlight = () => {
    if (debouncedTimerRef.current) clearTimeout(debouncedTimerRef.current);
    debouncedTimerRef.current = setTimeout(() => {
      performHighlight();
    }, 150);
  };

  const insertTextAtCursor = (textToInsert) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const before = content.slice(0, start);
    const after = content.slice(end);
    const newContent = before + textToInsert + after;
    pushHistory(content);
    setContent(newContent);
    ta.value = newContent;
    // move cursor
    const pos = start + textToInsert.length;
    ta.setSelectionRange(pos, pos);
    debouncedHighlight();
  };

  const handleIndent = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    // figure out current line start
    const lines = content.split('\n');
    let charCount = 0;
    let lineIndex = 0;
    while (lineIndex < lines.length && charCount + lines[lineIndex].length + 1 <= start) {
      charCount += lines[lineIndex].length + 1;
      lineIndex++;
    }
    const lineStart = charCount;
    const newContent =
      content.slice(0, lineStart) + '  ' + content.slice(lineStart);
    pushHistory(content);
    setContent(newContent);
    ta.value = newContent;
    // adjust selection
    const shift = 2;
    ta.setSelectionRange(start + shift, end + shift);
  };

  const handleOutdent = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    // current line start
    const lines = content.split('\n');
    let charCount = 0;
    let lineIndex = 0;
    while (lineIndex < lines.length && charCount + lines[lineIndex].length + 1 <= start) {
      charCount += lines[lineIndex].length + 1;
      lineIndex++;
    }
    const lineStart = charCount;
    // if two spaces exist
    if (content.slice(lineStart, lineStart + 2) === '  ') {
      const newContent =
        content.slice(0, lineStart) + content.slice(lineStart + 2);
      pushHistory(content);
      setContent(newContent);
      ta.value = newContent;
      const shift = -2;
      ta.setSelectionRange(start + shift, end + shift);
    }
  };

  const handleEnter = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    // find current line
    const before = content.slice(0, start);
    const lineStart = before.lastIndexOf('\n') + 1;
    const currentLine = before.slice(lineStart);
    const indentMatch = currentLine.match(/^(\s*)/);
    const indent = indentMatch ? indentMatch[0] : '';
    insertTextAtCursor('\n' + indent);
  };

  const toggleComment = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    // determine range of full lines touched by selection
    const before = content.slice(0, start);
    const after = content.slice(end);
    const lineStart = before.lastIndexOf('\n') + 1;
    let lineEnd;
    const afterNewline = after.indexOf('\n');
    if (afterNewline === -1) {
      lineEnd = content.length;
    } else {
      lineEnd = end + afterNewline;
    }
    const segment = content.slice(lineStart, lineEnd);
    const lines = segment.split('\n');
    const allCommented = lines.every((l) => /^\s*\/\//.test(l));
    const newLines = lines.map((l) => {
      if (allCommented) {
        return l.replace(/^(\s*)\/\/?\s?/, '$1');
      } else {
        return l.replace(/^(\s*)/, '$1// ');
      }
    });
    const newContent =
      content.slice(0, lineStart) + newLines.join('\n') + content.slice(lineEnd);
    pushHistory(content);
    setContent(newContent);
    ta.value = newContent;
  };

  const handleChordFirst = () => {
    chordStateRef.current.active = true;
    if (chordStateRef.current.timer) {
      clearTimeout(chordStateRef.current.timer);
    }
    chordStateRef.current.timer = setTimeout(() => {
      chordStateRef.current.active = false;
    }, 2000);
  };

  const handleKeyDown = (e) => {
    logEvent('keydown', e);
    // if chord waiting and user presses something other than ctrl+c, reset
    if (chordStateRef.current.active && !(e.key.toLowerCase() === 'c' && (e.ctrlKey || e.metaKey))) {
      chordStateRef.current.active = false;
      if (chordStateRef.current.timer) {
        clearTimeout(chordStateRef.current.timer);
      }
    }
    const isMod = e.ctrlKey || e.metaKey;
    // save
    if (isMod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      logAction('Save');
      return;
    }
    // undo
    if (isMod && !e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undo();
      return;
    }
    // redo
    if (isMod && e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      redo();
      return;
    }
    // comment toggle
    if (isMod && e.key === '/') {
      e.preventDefault();
      toggleComment();
      return;
    }
    // chord first key
    if (isMod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      handleChordFirst();
      return;
    }
    // chord second key
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      if (chordStateRef.current.active) {
        e.preventDefault();
        logAction('Chord Success');
        chordStateRef.current.active = false;
        clearTimeout(chordStateRef.current.timer);
        return;
      }
    }
    // indent/outdent
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        handleOutdent();
      } else {
        handleIndent();
      }
      return;
    }
    // enter indentation
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      handleEnter();
      return;
    }
    // other keys, let input event handle
  };

  const handleKeyUp = (e) => {
    logEvent('keyup', e);
  };

  const handleInput = (e) => {
    const ta = e.target;
    const newContent = ta.value;
    pushHistory(content);
    setContent(newContent);
    debouncedHighlight();
    logEvent('input', e);
  };

  const handleComposition = (type) => (e) => {
    logEvent(type, e);
  };

  return (
    <div className="app-container">
      <div className="editor-container" data-test-id="editor-container">
        <textarea
          ref={textareaRef}
          className="editor-input"
          data-test-id="editor-input"
          aria-multiline
          role="textbox"
          value={content}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          onInput={handleInput}
          onCompositionStart={handleComposition('compositionstart')}
          onCompositionUpdate={handleComposition('compositionupdate')}
          onCompositionEnd={handleComposition('compositionend')}
        />
      </div>
      <div className="event-dashboard" data-test-id="event-dashboard">
        <ul
          className="event-log-list"
          data-test-id="event-log-list"
          ref={logRef}
        >
          {logs.map((log, idx) => (
            <li key={idx} className="event-log-entry" data-test-id="event-log-entry">
              {log}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default App;
