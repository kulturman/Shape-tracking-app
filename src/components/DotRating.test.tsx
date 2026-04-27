import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DotRating } from './DotRating'

describe('DotRating', () => {
  it('renders 5 buttons', () => {
    render(<DotRating value={null} onChange={() => {}} />)
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(5)
  })

  it('calls onChange with clicked value', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<DotRating value={null} onChange={onChange} />)

    await user.click(screen.getByLabelText('3 sur 5'))
    expect(onChange).toHaveBeenCalledWith(3)
  })

  it('disables all buttons when disabled', () => {
    render(<DotRating value={2} onChange={() => {}} disabled />)
    const buttons = screen.getAllByRole('button')
    buttons.forEach((btn) => expect(btn).toBeDisabled())
  })
})
