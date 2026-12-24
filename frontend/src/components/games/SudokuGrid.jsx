const BOX_BORDER = 'border-content/25'
const CELL_BORDER = 'border-border'

function sameBox(a, r, c) {
  return Math.floor(a.row / 3) === Math.floor(r / 3) && Math.floor(a.col / 3) === Math.floor(c / 3)
}

function Cell({ value, row, col, isClue, isSelected, isPeer, isSameValue, isConflict, isHint, onSelect }) {
  const borderRight = col === 8 ? '' : col % 3 === 2 ? `border-r-2 ${BOX_BORDER}` : `border-r ${CELL_BORDER}`
  const borderBottom = row === 8 ? '' : row % 3 === 2 ? `border-b-2 ${BOX_BORDER}` : `border-b ${CELL_BORDER}`

  let bg = 'bg-transparent'
  if (isSelected) bg = 'bg-primary/25'
  else if (isSameValue) bg = 'bg-primary/10'
  else if (isPeer) bg = 'bg-surface-alt/70'

  let text = isClue ? 'text-content' : 'text-primary'
  if (isConflict) text = 'text-danger'
  else if (isHint) text = 'text-warning'

  return (
    <button
      type="button"
      onClick={() => onSelect(row, col)}
      aria-label={`Row ${row + 1}, column ${col + 1}${value ? `, ${value}` : ', empty'}`}
      className={`flex aspect-square items-center justify-center text-base font-medium transition-colors sm:text-lg ${borderRight} ${borderBottom} ${bg} ${text} ${isClue ? 'font-bold' : ''}`}
    >
      {value !== 0 ? value : ''}
    </button>
  )
}

export default function SudokuGrid({ grid, clues, selectedCell, onSelectCell, conflicts, hintedCells }) {
  return (
    <div
      className="grid aspect-square w-full max-w-md grid-cols-9 overflow-hidden rounded-2xl border-2 border-content/25 bg-surface"
      role="grid"
      aria-label="Sudoku grid"
    >
      {grid.map((rowValues, r) =>
        rowValues.map((value, c) => {
          const key = `${r},${c}`
          const isSelected = selectedCell?.row === r && selectedCell?.col === c
          const isPeer = Boolean(selectedCell) && !isSelected && (selectedCell.row === r || selectedCell.col === c || sameBox(selectedCell, r, c))
          const selectedValue = selectedCell ? grid[selectedCell.row][selectedCell.col] : 0
          const isSameValue = value !== 0 && selectedValue === value && !isSelected

          return (
            <Cell
              key={key}
              row={r}
              col={c}
              value={value}
              isClue={clues[r][c] !== 0}
              isSelected={isSelected}
              isPeer={isPeer}
              isSameValue={isSameValue}
              isConflict={conflicts.has(key)}
              isHint={hintedCells.has(key)}
              onSelect={onSelectCell}
            />
          )
        }),
      )}
    </div>
  )
}
