/**
 * Ctrl+F / Cmd+F find-in-conversation (dsh-quickfind).
 *
 * Owns a small find bar in the composer dock and searches the text currently
 * rendered in the conversation transcript. Matches are highlighted through the
 * document selection (no host DOM is rewritten) and scrolled into view inside
 * the conversation scrollport.
 *
 * Scope: only what is rendered. History that the transcript has not paged in
 * yet, and collapsed process rows, are not searched.
 */
window.__ModuleLoader__.load({
  id: 'dsh-quickfind',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const zh = typeof navigator !== 'undefined' && /^zh/i.test(navigator.language || '')
    const text = zh
      ? {
          placeholder: '在对话中查找（回车搜索）',
          none: '无匹配',
          prev: '上一个 (Shift+Enter)',
          next: '下一个 (Enter)',
          close: '关闭 (Esc)',
          label: '在对话中查找',
        }
      : {
          placeholder: 'Find in conversation (Enter to search)',
          none: 'No matches',
          prev: 'Previous (Shift+Enter)',
          next: 'Next (Enter)',
          close: 'Close (Esc)',
          label: 'Find in conversation',
        }

    // ---- tiny external store shared by the shortcut and the component ----
    let state = { open: false, query: '', count: 0, index: -1 }
    const listeners = new Set()
    let matches = []
    /** Query edited since the last collect: typing never searches on its own. */
    let stale = false
    /** Set while a keystroke must keep the caret in the search field. */
    let wantFocus = false

    function set(patch) {
      state = { ...state, ...patch }
      for (const listener of listeners) listener()
    }

    function subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }

    // ---- transcript lookup ----

    /** Scrollport of the conversation currently on screen, if any. */
    function activeScroll() {
      const all = document.querySelectorAll('[data-conversation-scroll]')
      for (const element of all) {
        if (element.getClientRects().length > 0) return element
      }
      return null
    }

    function acceptable(node) {
      if (node.nodeType !== Node.TEXT_NODE) return false
      const value = node.nodeValue
      if (value === null || value.trim() === '') return false
      const parent = node.parentElement
      if (parent === null) return false
      if (parent.closest('[hidden]') !== null) return false
      if (parent.closest('script,style,noscript,template') !== null) return false
      if (parent.closest('[data-composer-seat]') !== null) return false
      return true
    }

    /** All case-insensitive occurrences of `query` inside one text node. */
    function occurrences(node, query) {
      const haystack = node.nodeValue.toLowerCase()
      const needle = query.toLowerCase()
      const found = []
      let from = 0
      for (;;) {
        const at = haystack.indexOf(needle, from)
        if (at < 0) break
        found.push({ node, start: at, end: at + needle.length })
        from = at + needle.length
      }
      return found
    }

    function collect(query) {
      const needle = query.trim()
      if (needle === '') return []
      const scroll = activeScroll()
      if (scroll === null) return []
      const root = scroll.querySelector('[data-chat-flow]') ?? scroll
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => (acceptable(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
      })
      const found = []
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        for (const hit of occurrences(node, needle)) found.push(hit)
      }
      return found
    }

    /** Select one match (native highlight) and center it inside the scrollport. */
    function reveal(match) {
      if (match === undefined) return
      const range = document.createRange()
      range.setStart(match.node, match.start)
      range.setEnd(match.node, match.end)
      const selection = window.getSelection()
      if (selection !== null) {
        selection.removeAllRanges()
        selection.addRange(range)
      }
      const element = match.node.parentElement
      const scroll = element === null ? null : element.closest('[data-conversation-scroll]')
      if (scroll === null) return
      const box = range.getBoundingClientRect()
      const view = scroll.getBoundingClientRect()
      const target = box.top - view.top - scroll.clientHeight / 2 + box.height / 2
      scroll.scrollTop += target
    }

    function refresh() {
      matches = collect(state.query)
      stale = false
      const index = matches.length === 0 ? -1 : 0
      set({ count: matches.length, index })
      reveal(matches[index])
    }

    function step(direction) {
      if (stale) {
        refresh()
        return
      }
      if (matches.length === 0) return
      const index = (state.index + direction + matches.length) % matches.length
      set({ index })
      reveal(matches[index])
    }

    function open() {
      set({ open: true })
      wantFocus = true
      if (state.query.trim() !== '') stale = true
    }

    function close() {
      set({ open: false })
      wantFocus = false
      const selection = window.getSelection()
      if (selection !== null) selection.removeAllRanges()
    }

    // ---- bar ----

    function FindBar() {
      const current = React.useSyncExternalStore(subscribe, () => state)
      const inputRef = React.useRef(null)

      React.useEffect(() => {
        if (!current.open) return undefined
        const input = inputRef.current
        if (input !== null) {
          input.focus()
          input.select()
        }
        return undefined
      }, [current.open])

      // A keystroke must leave the caret in this field. The slot outlet can
      // refocus the composer while it re-renders, so restore focus on the next
      // frame instead of relying on the field keeping it.
      React.useEffect(() => {
        if (!wantFocus || !current.open) return undefined
        const input = inputRef.current
        if (input === null) return undefined
        const frame = window.requestAnimationFrame(() => {
          wantFocus = false
          if (document.activeElement === input) return
          input.focus()
          const end = input.value.length
          input.setSelectionRange(end, end)
        })
        return () => window.cancelAnimationFrame(frame)
      })

      if (!current.open) return null

      const status = current.query.trim() === '' || stale
        ? ''
        : current.count === 0
          ? text.none
          : `${current.index + 1}/${current.count}`

      return h(
        'div',
        { style: { display: 'flex', justifyContent: 'flex-end', padding: '4px 0' } },
        h(
          'div',
          {
            role: 'search',
            'aria-label': text.label,
            onClick: (event) => event.stopPropagation(),
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 8px',
              borderRadius: '8px',
              border: '1px solid var(--dsw-alias-border-base, rgba(0,0,0,.15))',
              background: 'var(--dsw-alias-bg-elevated, rgba(255,255,255,.96))',
              boxShadow: '0 2px 10px rgba(0,0,0,.12)',
              fontSize: '12px',
              color: 'var(--dsw-alias-text-primary, inherit)',
            },
          },
          h('input', {
            ref: inputRef,
            value: current.query,
            placeholder: text.placeholder,
            'aria-label': text.label,
            onChange: (event) => {
              // Typing only edits the query; Enter / arrows run the search.
              stale = true
              wantFocus = true
              set({ query: event.target.value, count: 0, index: -1 })
            },
            onKeyDown: (event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                step(event.shiftKey ? -1 : 1)
              } else if (event.key === 'Escape') {
                event.preventDefault()
                close()
              } else if (event.key === 'ArrowDown') {
                event.preventDefault()
                step(1)
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                step(-1)
              }
              event.stopPropagation()
            },
            style: {
              width: '180px',
              border: 'none',
              outline: 'none',
              background: 'transparent',
              color: 'inherit',
              fontSize: '12px',
            },
          }),
          h('span', { style: { minWidth: '34px', textAlign: 'center', opacity: 0.7 } }, status),
          h(
            'button',
            {
              type: 'button',
              title: text.prev,
              'aria-label': text.prev,
              onClick: () => step(-1),
              style: iconStyle,
            },
            '↑',
          ),
          h(
            'button',
            {
              type: 'button',
              title: text.next,
              'aria-label': text.next,
              onClick: () => step(1),
              style: iconStyle,
            },
            '↓',
          ),
          h(
            'button',
            {
              type: 'button',
              title: text.close,
              'aria-label': text.close,
              onClick: () => close(),
              style: iconStyle,
            },
            '✕',
          ),
        ),
      )
    }

    const iconStyle = {
      width: '20px',
      height: '20px',
      lineHeight: '18px',
      padding: 0,
      border: 'none',
      borderRadius: '4px',
      background: 'transparent',
      color: 'inherit',
      cursor: 'pointer',
      opacity: 0.75,
    }

    // ---- plugin ----

    function shortcut(event) {
      const isFind = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey
        && (event.key === 'f' || event.key === 'F')
      if (isFind) {
        if (activeScroll() === null) return
        event.preventDefault()
        event.stopPropagation()
        open()
        return
      }
      if (event.key === 'Escape' && state.open) close()
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.effect(() => {
          window.addEventListener('keydown', shortcut, true)
          return () => {
            window.removeEventListener('keydown', shortcut, true)
            listeners.clear()
          }
        }, 'quickfind shortcut')

        ctx.slots.inject('conversation.composer.dock', () =>
          ctx.slots.register(
            {
              name: 'conversation.composer.dock',
              id: 'quickfind',
              order: 90,
            },
            FindBar,
          ),
        )
      },
    }
  },
})
