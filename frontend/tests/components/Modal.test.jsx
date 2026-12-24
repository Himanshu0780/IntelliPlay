import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import Modal from '../../src/components/ui/Modal'

/** A page with a button that opens the dialog — so we can check where focus goes back to. */
function Page({ onClose = () => {}, withCancelRef = false }) {
  const [open, setOpen] = useState(false)
  const cancelRef = useRef(null)
  return (
    <div>
      <button onClick={() => setOpen(true)}>Open it</button>
      {open && (
        <Modal
          title="Are you sure?"
          initialFocusRef={withCancelRef ? cancelRef : undefined}
          onClose={() => {
            onClose()
            setOpen(false)
          }}
          footer={
            <>
              <button ref={cancelRef}>Cancel</button>
              <button>Confirm</button>
            </>
          }
        >
          <p>Body text</p>
        </Modal>
      )}
    </div>
  )
}

async function openIt(props) {
  const user = userEvent.setup()
  render(<Page {...props} />)
  await user.click(screen.getByRole('button', { name: 'Open it' }))
  return user
}

describe('Modal', () => {
  it('is an accessible dialog, named by its title', async () => {
    await openIt()
    const dialog = screen.getByRole('dialog', { name: 'Are you sure?' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveTextContent('Body text')
  })

  it('closes on Escape', async () => {
    const onClose = vi.fn()
    const user = await openIt({ onClose })
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes when you click the backdrop, but not when you click inside the dialog', async () => {
    const onClose = vi.fn()
    const user = await openIt({ onClose })
    await user.click(screen.getByText('Body text'))
    expect(onClose).not.toHaveBeenCalled()

    await user.click(screen.getByRole('dialog').parentElement) // the dimmed backdrop around it
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('puts focus on the element you ask for first (the safe "Cancel" for a destructive dialog)', async () => {
    await openIt({ withCancelRef: true })
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('otherwise focuses the first thing inside it', async () => {
    await openIt()
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
  })

  it('keeps Tab inside the dialog, wrapping around in both directions', async () => {
    const user = await openIt()
    const close = screen.getByRole('button', { name: 'Close' })
    const confirm = screen.getByRole('button', { name: 'Confirm' })

    confirm.focus()
    await user.tab() // past the last control → back to the first
    expect(close).toHaveFocus()

    await user.tab({ shift: true }) // before the first control → around to the last
    expect(confirm).toHaveFocus()
  })

  it('stops the page behind from scrolling, and lets it scroll again afterwards', async () => {
    const user = await openIt()
    expect(document.body.style.overflow).toBe('hidden')
    await user.keyboard('{Escape}')
    expect(document.body.style.overflow).toBe('')
  })

  it('hands focus back to whatever opened it', async () => {
    const user = await openIt()
    expect(screen.getByRole('button', { name: 'Open it' })).not.toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Open it' })).toHaveFocus()
  })
})
