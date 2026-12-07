// components/Board.tsx — SVG 棋盘（design §3.1，AC-03/05/24/25/27）
// 内部坐标固定 616×616（14×44px 桌面间距）；热区=以交叉点为圆心、半径≤半间距的圆（Q3-2）

import { useState } from 'react'
import { BOARD_SIZE, type Board, type Pos } from '../game/board'

interface BoardProps {
  board: Board
  myColor: 1 | 2
  lastMove: Pos | null
  winningLine: Pos[] | null
  disabled: boolean
  onPlace: (x: number, y: number) => void
}

const VIEWBOX = 616
const PAD = 22
const CELL = 44
const STAR_POINTS: Pos[] = [
  [3, 3],
  [11, 3],
  [7, 7],
  [3, 11],
  [11, 11],
]

const pos = (i: number) => PAD + i * CELL
const colName = (x: number) => String.fromCharCode(65 + x)
const rowName = (y: number) => String(y + 1)

export function Board({ board, myColor, lastMove, winningLine, disabled, onPlace }: BoardProps) {
  const [hover, setHover] = useState<Pos | null>(null)
  const winSet = new Set<number>()
  if (winningLine) {
    for (const [x, y] of winningLine) winSet.add(y * BOARD_SIZE + x)
  }
  const canClick = !disabled

  const tryPlace = (x: number, y: number) => {
    if (!canClick) return
    if (board[y][x] !== 0) return // 已占点无效（FR-12）
    onPlace(x, y)
  }

  const ariaLabel = (x: number, y: number) => {
    const cell = board[y][x]
    const colorText = cell === 1 ? '黑棋' : cell === 2 ? '白棋' : '空格'
    return `${colName(x)}${rowName(y)}，${colorText}`
  }

  return (
    <div className="board-wrap">
      <svg
        className="board"
        viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
        role="grid"
        aria-label="五子棋盘 15×15"
      >
        {/* 背景 */}
        <rect x="0" y="0" width={VIEWBOX} height={VIEWBOX} className="board-bg" />

        {/* 坐标标注（FR-10） */}
        {Array.from({ length: BOARD_SIZE }, (_, x) => (
          <text key={`col-${x}`} x={pos(x)} y={12} className="coord-label" textAnchor="middle">
            {colName(x)}
          </text>
        ))}
        {Array.from({ length: BOARD_SIZE }, (_, y) => (
          /* m-2 修复：x=10 时「15」（13px 约 14.4px 宽）左缘 ≈ -4.4px 被 viewBox 裁切 → x=16 留安全边距 */
          <text key={`row-${y}`} x={16} y={pos(y) + 4} className="coord-label" textAnchor="end">
            {rowName(y)}
          </text>
        ))}

        {/* 网格线 */}
        {Array.from({ length: BOARD_SIZE }, (_, i) => (
          <g key={`line-${i}`}>
            <line x1={PAD} y1={pos(i)} x2={VIEWBOX - PAD} y2={pos(i)} className="grid-line" />
            <line x1={pos(i)} y1={PAD} x2={pos(i)} y2={VIEWBOX - PAD} className="grid-line" />
          </g>
        ))}

        {/* 天元/星位 */}
        {STAR_POINTS.map(([x, y]) => (
          <circle key={`star-${x}-${y}`} cx={pos(x)} cy={pos(y)} r={4} className="star-point" />
        ))}

        {/* 棋子 */}
        {board.map((row, y) =>
          row.map((c, x) => {
            if (c === 0) return null
            const isLast = lastMove && lastMove[0] === x && lastMove[1] === y
            const winIdx = winningLine ? winningLine.findIndex(([wx, wy]) => wx === x && wy === y) : -1
            return (
              <g key={`piece-${x}-${y}`}>
                <circle
                  cx={pos(x)}
                  cy={pos(y)}
                  r={CELL * 0.43}
                  className={`piece ${c === 1 ? 'piece-black' : 'piece-white'} ${isLast ? 'last-move' : ''} ${winIdx >= 0 ? 'win-piece' : ''}`}
                  style={winIdx >= 0 ? { animationDelay: `${winIdx * 120}ms` } : undefined}
                />
                {isLast && winIdx < 0 && (
                  <circle cx={pos(x)} cy={pos(y)} r={CELL * 0.47} className="last-move-ring" />
                )}
              </g>
            )
          }),
        )}

        {/* 悬停预览（FR-13）：仅鼠标悬停空格显示半透明己方棋子 */}
        {hover &&
          board[hover[1]][hover[0]] === 0 &&
          canClick && (
            <circle
              cx={pos(hover[0])}
              cy={pos(hover[1])}
              r={CELL * 0.43}
              className="hover-preview"
              style={myColor === 1 ? undefined : { fill: '#fff' }}
            />
          )}

        {/* 热区：每交叉点一个透明圆，半径=半间距（Q3-2），最后绘制保证可点 */}
        {board.map((row, y) =>
          row.map((_, x) => (
            <circle
              key={`hot-${x}-${y}`}
              cx={pos(x)}
              cy={pos(y)}
              r={CELL / 2}
              className="hot-zone"
              role="button"
              tabIndex={0}
              aria-label={ariaLabel(x, y)}
              onClick={() => tryPlace(x, y)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  tryPlace(x, y)
                }
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') setHover([x, y])
              }}
              onPointerLeave={() => setHover(null)}
            />
          )),
        )}
      </svg>
    </div>
  )
}
