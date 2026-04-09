import { useEffect, useRef, useState } from 'react'

const STORAGE_KEY = 'virtual-magnetic-poetry-state'
const GRID_SIZE = 24
const BLOCK_WIDTH = 132
const BLOCK_HEIGHT = 44
const POOL_DELETE_THRESHOLD = 88

function createId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

function parseImportText(input) {
  return input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((label) => ({
      id: createId('pool'),
      label,
    }))
}

function readStoredState() {
  if (typeof window === 'undefined') {
    return { poolBlocks: [], workspaceBlocks: [] }
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return { poolBlocks: [], workspaceBlocks: [] }
    }

    const parsed = JSON.parse(raw)
    const poolBlocks = Array.isArray(parsed?.poolBlocks)
      ? parsed.poolBlocks.filter(
          (block) =>
            typeof block?.id === 'string' && typeof block?.label === 'string',
        )
      : []
    const workspaceBlocks = Array.isArray(parsed?.workspaceBlocks)
      ? parsed.workspaceBlocks.filter(
          (block) =>
            typeof block?.id === 'string' &&
            typeof block?.templateId === 'string' &&
            typeof block?.label === 'string' &&
            typeof block?.x === 'number' &&
            typeof block?.y === 'number',
        )
      : []

    return { poolBlocks, workspaceBlocks }
  } catch {
    return { poolBlocks: [], workspaceBlocks: [] }
  }
}

function snapCoordinate(value) {
  return Math.max(0, Math.round(value / GRID_SIZE) * GRID_SIZE)
}

function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum)
}

function arePoolBlocksEquivalent(nextBlocks, currentBlocks) {
  if (nextBlocks.length !== currentBlocks.length) {
    return false
  }

  return nextBlocks.every((block, index) => block.label === currentBlocks[index]?.label)
}

function App() {
  const initialState = useRef(readStoredState())
  const [poolBlocks, setPoolBlocks] = useState(initialState.current.poolBlocks)
  const [workspaceBlocks, setWorkspaceBlocks] = useState(
    initialState.current.workspaceBlocks,
  )
  const [importValue, setImportValue] = useState(
    initialState.current.poolBlocks.map((block) => block.label).join('\n'),
  )
  const [importFeedback, setImportFeedback] = useState('')
  const [dragState, setDragState] = useState(null)

  const appRef = useRef(null)
  const poolRef = useRef(null)
  const workspaceRef = useRef(null)
  const dragStateRef = useRef(null)

  useEffect(() => {
    dragStateRef.current = dragState
  }, [dragState])

  useEffect(() => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ poolBlocks, workspaceBlocks }),
    )
  }, [poolBlocks, workspaceBlocks])

  useEffect(() => {
    function handlePointerMove(event) {
      const activeDrag = dragStateRef.current

      if (!activeDrag) {
        return
      }

      const point = { x: event.clientX, y: event.clientY }
      const poolRect = poolRef.current?.getBoundingClientRect()
      const workspaceRect = workspaceRef.current?.getBoundingClientRect()
      const overPool =
        poolRect &&
        point.x >= poolRect.left &&
        point.x <= poolRect.right &&
        point.y >= poolRect.top &&
        point.y <= poolRect.bottom
      const overWorkspace =
        workspaceRect &&
        point.x >= workspaceRect.left &&
        point.x <= workspaceRect.right &&
        point.y >= workspaceRect.top &&
        point.y <= workspaceRect.bottom

      setDragState((current) =>
        current
          ? {
              ...current,
              pointerX: point.x,
              pointerY: point.y,
              dropTarget: overPool ? 'pool' : overWorkspace ? 'workspace' : null,
            }
          : current,
      )
    }

    function handlePointerUp(event) {
      const activeDrag = dragStateRef.current

      if (!activeDrag) {
        return
      }

      if (activeDrag.origin === 'pool' && activeDrag.dropTarget === 'workspace') {
        addWorkspaceBlock(activeDrag, event.clientX, event.clientY)
      }

      if (
        activeDrag.origin === 'workspace' &&
        activeDrag.dropTarget === 'workspace'
      ) {
        moveWorkspaceBlock(activeDrag, event.clientX, event.clientY)
      }

      if (activeDrag.origin === 'workspace' && activeDrag.dropTarget === 'pool') {
        setWorkspaceBlocks((current) =>
          current.filter((block) => block.id !== activeDrag.block.id),
        )
      }

      setDragState(null)
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [])

  function getWorkspaceCoordinates(pointerX, pointerY) {
    const workspaceRect = workspaceRef.current?.getBoundingClientRect()

    if (!workspaceRect) {
      return { x: 0, y: 0 }
    }

    const maxX = Math.max(0, workspaceRect.width - BLOCK_WIDTH)
    const maxY = Math.max(0, workspaceRect.height - BLOCK_HEIGHT)

    const x = clamp(
      snapCoordinate(pointerX - workspaceRect.left - BLOCK_WIDTH / 2),
      0,
      maxX,
    )
    const y = clamp(
      snapCoordinate(pointerY - workspaceRect.top - BLOCK_HEIGHT / 2),
      0,
      maxY,
    )

    return { x, y }
  }

  function addWorkspaceBlock(activeDrag, pointerX, pointerY) {
    const position = getWorkspaceCoordinates(pointerX, pointerY)

    setWorkspaceBlocks((current) => [
      ...current,
      {
        id: createId('workspace'),
        templateId: activeDrag.block.id,
        label: activeDrag.block.label,
        x: position.x,
        y: position.y,
      },
    ])
  }

  function moveWorkspaceBlock(activeDrag, pointerX, pointerY) {
    const position = getWorkspaceCoordinates(pointerX, pointerY)

    setWorkspaceBlocks((current) =>
      current.map((block) =>
        block.id === activeDrag.block.id
          ? { ...block, x: position.x, y: position.y }
          : block,
      ),
    )
  }

  function beginDrag(event, origin, block) {
    event.preventDefault()

    if (event.pointerType === 'mouse' && event.button !== 0) {
      return
    }

    event.currentTarget.setPointerCapture?.(event.pointerId)

    setDragState({
      origin,
      block,
      pointerX: event.clientX,
      pointerY: event.clientY,
      dropTarget: origin === 'workspace' ? 'workspace' : null,
    })
  }

  function handleImport() {
    const nextPoolBlocks = parseImportText(importValue)
    const keepWorkspace = arePoolBlocksEquivalent(nextPoolBlocks, poolBlocks)

    setPoolBlocks(nextPoolBlocks)
    setWorkspaceBlocks((current) => (keepWorkspace ? current : []))
    setImportFeedback(
      nextPoolBlocks.length
        ? `Imported ${nextPoolBlocks.length} block${nextPoolBlocks.length === 1 ? '' : 's'}.`
        : 'No blocks imported. Add one word or phrase per line.',
    )
  }

  function handleFileImport(event) {
    const [file] = event.target.files || []

    if (!file) {
      return
    }

    file.text().then((text) => {
      setImportValue(text)
      setImportFeedback(`Loaded ${file.name}. Click import to replace the pool.`)
    })
  }

  function clearWorkspace() {
    setWorkspaceBlocks([])
  }

  function resetAll() {
    setPoolBlocks([])
    setWorkspaceBlocks([])
    setImportValue('')
    setImportFeedback('Cleared the pool and workspace.')
    window.localStorage.removeItem(STORAGE_KEY)
  }

  return (
    <div className="app-shell" ref={appRef}>
      <header className="hero">
        <div>
          <p className="eyebrow">Virtual Magnetic Poetry</p>
          <h1>Build poems by tossing digital magnets onto the board.</h1>
          <p className="hero-copy">
            Import a list of words or phrases, drag copies into the workspace,
            move them around, and fling them back to the pool when you are done.
          </p>
        </div>
      </header>

      <main className="layout">
        <section className="panel import-panel">
          <div className="section-heading">
            <h2>Import block pool</h2>
            <p>Use one word or phrase per line. Multi-word phrases stay together.</p>
          </div>

          <textarea
            className="import-textarea"
            value={importValue}
            onChange={(event) => setImportValue(event.target.value)}
            placeholder={'moonlight\nstrawberry jam\nbetween the thunder'}
          />

          <div className="button-row">
            <button className="primary-button" onClick={handleImport} type="button">
              Import list
            </button>
            <label className="secondary-button">
              Upload .txt
              <input
                accept=".txt,text/plain"
                className="hidden-input"
                onChange={handleFileImport}
                type="file"
              />
            </label>
          </div>

          <p className="helper-text">{importFeedback || 'Paste up to 100 lines to build your pool.'}</p>
        </section>

        <section className="surface-grid">
          <section className="panel pool-panel">
            <div className="section-heading inline-heading">
              <div>
                <h2>Block pool</h2>
                <p>Drag from here to create copies in the workspace.</p>
              </div>
              <span className="pill">{poolBlocks.length} total</span>
            </div>

            <div className="pool-drop-hint" ref={poolRef}>
              <span>Drop workspace blocks here to remove them.</span>
            </div>

            {poolBlocks.length ? (
              <div className="pool-list">
                {poolBlocks.map((block) => (
                  <button
                    className={`magnet magnet-pool ${
                      dragState?.origin === 'pool' && dragState.block.id === block.id
                        ? 'is-dragging'
                        : ''
                    }`}
                    key={block.id}
                    onPointerDown={(event) => beginDrag(event, 'pool', block)}
                    type="button"
                  >
                    {block.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                Import a list to fill the pool with movable blocks.
              </div>
            )}
          </section>

          <section className="panel workspace-panel">
            <div className="section-heading inline-heading">
              <div>
                <h2>Workspace</h2>
                <p>Blocks snap to the grid. Drag them back to the pool to delete.</p>
              </div>
              <div className="button-row compact-row">
                <button className="ghost-button" onClick={clearWorkspace} type="button">
                  Clear workspace
                </button>
                <button className="ghost-button" onClick={resetAll} type="button">
                  Reset all
                </button>
              </div>
            </div>

            <div className="workspace-board" ref={workspaceRef}>
              <div className="workspace-grid" />
              {workspaceBlocks.map((block) => (
                <button
                  className={`magnet magnet-workspace ${
                    dragState?.origin === 'workspace' &&
                    dragState.block.id === block.id
                      ? 'is-dragging'
                      : ''
                  }`}
                  key={block.id}
                  onPointerDown={(event) => beginDrag(event, 'workspace', block)}
                  style={{
                    left: `${block.x}px`,
                    top: `${block.y}px`,
                  }}
                  type="button"
                >
                  {block.label}
                </button>
              ))}

              {!workspaceBlocks.length && (
                <div className="workspace-empty">
                  <strong>Your fridge door is empty.</strong>
                  <span>Pull blocks from the pool and arrange them on the grid.</span>
                </div>
              )}
            </div>
          </section>
        </section>
      </main>

      {dragState && (
        <div
          className={`drag-preview ${
            dragState.dropTarget === 'workspace'
              ? 'is-workspace-target'
              : dragState.dropTarget === 'pool'
                ? 'is-pool-target'
                : ''
          }`}
          style={{
            left: `${dragState.pointerX}px`,
            top: `${dragState.pointerY}px`,
            width: `${BLOCK_WIDTH}px`,
            minHeight: `${BLOCK_HEIGHT}px`,
          }}
        >
          <span>{dragState.block.label}</span>
          {dragState.origin === 'workspace' && dragState.pointerY <= POOL_DELETE_THRESHOLD && (
            <small>Release over the pool to remove</small>
          )}
        </div>
      )}
    </div>
  )
}

export default App
