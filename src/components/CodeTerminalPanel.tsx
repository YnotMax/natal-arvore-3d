import React from 'react';
import type { TreeNameEntry } from '../lib/supabaseNames';

interface CodeTerminalPanelProps {
  names: TreeNameEntry[];
  visitorName: string;
  isOpen: boolean;
  onToggle: () => void;
  source: 'supabase' | 'local';
}

export const CodeTerminalPanel = React.memo<CodeTerminalPanelProps>(
  ({ names, visitorName, isOpen, onToggle, source }) => {
    const displayedNames = names
      .slice(-10)
      .map((n) => JSON.stringify(n.nome))
      .join(', ');

    const activeLabel = visitorName ? JSON.stringify(visitorName) : '"você"';

    return (
      <section
        className={`code-panel-wrap ${isOpen ? 'code-panel-wrap--open' : ''}`}
        aria-label="Painel de código christmas_tree.py"
      >
        <div className="code-panel-status">
          <span className="code-status-author">@tony_max_silva</span>
          <span className="code-status-metrics">
            nomes {names.length} · {source === 'supabase' ? 'ao vivo' : 'local'} · 60fps
          </span>
          <button
            type="button"
            className="code-panel-toggle"
            onClick={onToggle}
            aria-expanded={isOpen}
          >
            {isOpen ? 'minimizar' : 'christmas_tree.py'}
          </button>
        </div>

        {isOpen && (
          <div className="code-panel-body">
            <div className="code-panel-header">
              <span className="code-panel-filename">christmas_tree.py</span>
              <span className="code-panel-running">● running · WebGL</span>
            </div>
            <pre className="code-panel-pre">
              <code>
                <span className="code-ln">01</span>{' '}
                <span className="code-kw">autor</span> ={' '}
                <span className="code-str">&quot;Tony Max (@tony_max_silva)&quot;</span>
                {'\n'}
                <span className="code-ln">02</span>{' '}
                <span className="code-kw">visitante</span> ={' '}
                <span className="code-str">{activeLabel}</span>
                {'\n'}
                <span className="code-ln">03</span>{' '}
                <span className="code-kw">nomes</span> = [
                <span className="code-arr">{displayedNames}</span>]
                {'\n'}
                <span className="code-ln">04</span>{' '}
                <span className="code-fn">desejar</span>(
                <span className="code-str">&quot;Feliz Natal &amp; Próspero 2027 ✨&quot;</span>,{' '}
                <span className="code-kw">nomes</span>)
              </code>
            </pre>
          </div>
        )}
      </section>
    );
  },
);

CodeTerminalPanel.displayName = 'CodeTerminalPanel';
