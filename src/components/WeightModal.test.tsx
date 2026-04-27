import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WeightModal } from './WeightModal'

describe('WeightModal', () => {
  it('does not render when closed', () => {
    render(
      <WeightModal
        open={false}
        initialWeight={null}
        onClose={() => {}}
        onSave={async () => {}}
      />,
    )
    expect(screen.queryByText('Pesée du jour')).not.toBeInTheDocument()
  })

  it('renders when open', () => {
    render(
      <WeightModal
        open={true}
        initialWeight={null}
        onClose={() => {}}
        onSave={async () => {}}
      />,
    )
    expect(screen.getByText('Pesée du jour')).toBeInTheDocument()
  })

  it('pre-fills with initial weight', () => {
    render(
      <WeightModal
        open={true}
        initialWeight={85.5}
        onClose={() => {}}
        onSave={async () => {}}
      />,
    )
    const input = screen.getByRole('spinbutton')
    expect(input).toHaveValue(85.5)
  })

  it('calls onSave with entered weight', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn().mockResolvedValue(undefined)
    const onClose = vi.fn()

    render(
      <WeightModal
        open={true}
        initialWeight={null}
        onClose={onClose}
        onSave={onSave}
      />,
    )

    const input = screen.getByRole('spinbutton')
    await user.type(input, '92.3')
    await user.click(screen.getByText('Enregistrer'))

    expect(onSave).toHaveBeenCalledWith(92.3)
    expect(onClose).toHaveBeenCalled()
  })

  it('does not call onSave when input is empty', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()

    render(
      <WeightModal
        open={true}
        initialWeight={null}
        onClose={() => {}}
        onSave={onSave}
      />,
    )

    await user.click(screen.getByText('Enregistrer'))
    expect(onSave).not.toHaveBeenCalled()
  })

  it('calls onClose when cancel is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    render(
      <WeightModal
        open={true}
        initialWeight={80}
        onClose={onClose}
        onSave={async () => {}}
      />,
    )

    await user.click(screen.getByText('Annuler'))
    expect(onClose).toHaveBeenCalled()
  })
})
