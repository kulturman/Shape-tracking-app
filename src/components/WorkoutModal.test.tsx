import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WorkoutModal } from './WorkoutModal'
import type { Exercise, WorkoutSet } from '../lib/database.types'

function makeExercise(overrides: Partial<Exercise> = {}): Exercise {
  return {
    id: 'ex-1',
    user_id: 'user-1',
    name: 'Développé couché',
    category: 'Poitrine',
    created_at: '2026-01-01T00:00:00Z',
    archived_at: null,
    ...overrides,
  }
}

const exercises = [
  makeExercise({ id: 'ex-1', name: 'Développé couché' }),
  makeExercise({ id: 'ex-2', name: 'Squat', category: 'Jambes' }),
]

// A stable set of props; individual tests override what they need.
function renderModal(props: Partial<React.ComponentProps<typeof WorkoutModal>> = {}) {
  const onSave = vi.fn().mockResolvedValue(undefined)
  const onClose = vi.fn()
  const onCreateExercise = vi.fn()
  render(
    <WorkoutModal
      open
      exercises={exercises}
      sets={[]}
      minDate="2020-01-01"
      onClose={onClose}
      onSave={onSave}
      onCreateExercise={onCreateExercise}
      {...props}
    />,
  )
  return { onSave, onClose, onCreateExercise }
}

describe('WorkoutModal', () => {
  it('does not render when closed', () => {
    renderModal({ open: false })
    expect(screen.queryByText('Ajouter un exercice')).not.toBeInTheDocument()
  })

  it('saves a single series with load and reps', async () => {
    const user = userEvent.setup()
    const { onSave } = renderModal()

    await user.type(screen.getByLabelText('Charge série 1'), '80')
    await user.type(screen.getByLabelText('Répétitions série 1'), '8')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(onSave).toHaveBeenCalledTimes(1)
    const arg = onSave.mock.calls[0][0]
    expect(arg.exerciseId).toBe('ex-1')
    expect(arg.series).toEqual([{ max_load_kg: 80, reps: 8, notes: null }])
  })

  it('supports several series with different reps', async () => {
    const user = userEvent.setup()
    const { onSave } = renderModal()

    await user.type(screen.getByLabelText('Charge série 1'), '80')
    await user.type(screen.getByLabelText('Répétitions série 1'), '8')
    await user.click(screen.getByRole('button', { name: '+ Ajouter une série' }))
    // Load is inherited from the previous series (80), only reps are typed.
    await user.type(screen.getByLabelText('Répétitions série 2'), '7')
    await user.click(screen.getByRole('button', { name: '+ Ajouter une série' }))
    const load3 = screen.getByLabelText('Charge série 3')
    await user.clear(load3)
    await user.type(load3, '75')
    await user.type(screen.getByLabelText('Répétitions série 3'), '6')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(onSave.mock.calls[0][0].series).toEqual([
      { max_load_kg: 80, reps: 8, notes: null },
      { max_load_kg: 80, reps: 7, notes: null },
      { max_load_kg: 75, reps: 6, notes: null },
    ])
  })

  it('prefills a new series with the previous load, still editable, without copying reps', async () => {
    const user = userEvent.setup()
    const { onSave } = renderModal()

    await user.type(screen.getByLabelText('Charge série 1'), '80')
    await user.type(screen.getByLabelText('Répétitions série 1'), '8')
    await user.click(screen.getByRole('button', { name: '+ Ajouter une série' }))

    // Load is inherited, reps are left blank.
    expect(screen.getByLabelText('Charge série 2')).toHaveValue(80)
    expect(screen.getByLabelText('Répétitions série 2')).toHaveValue(null)

    // Same load: only reps typed.
    await user.type(screen.getByLabelText('Répétitions série 2'), '7')
    await user.click(screen.getByRole('button', { name: '+ Ajouter une série' }))

    // Different load: typed over the inherited one.
    const load3 = screen.getByLabelText('Charge série 3')
    await user.clear(load3)
    await user.type(load3, '75')
    await user.type(screen.getByLabelText('Répétitions série 3'), '6')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(onSave.mock.calls[0][0].series).toEqual([
      { max_load_kg: 80, reps: 8, notes: null },
      { max_load_kg: 80, reps: 7, notes: null },
      { max_load_kg: 75, reps: 6, notes: null },
    ])
  })

  it('defaults to force and saves the chosen training type', async () => {
    const user = userEvent.setup()
    const { onSave } = renderModal()

    expect(screen.getByRole('radio', { name: 'Force' })).toBeChecked()

    await user.click(screen.getByRole('radio', { name: 'Hypertrophie' }))
    await user.type(screen.getByLabelText('Charge série 1'), '60')
    await user.type(screen.getByLabelText('Répétitions série 1'), '12')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(onSave.mock.calls[0][0].trainingType).toBe('hypertrophie')
  })

  it('prefills the training type of an existing session when editing', () => {
    const existing: WorkoutSet[] = [
      {
        id: 's1',
        user_id: 'user-1',
        exercise_id: 'ex-1',
        date: '2026-07-10',
        set_number: 1,
        max_load_kg: 60,
        reps: 12,
        training_type: 'hypertrophie',
        notes: null,
        created_at: '2026-07-10T00:00:00Z',
      },
    ]
    renderModal({
      sets: existing,
      initialDate: '2026-07-10',
      initialExerciseId: 'ex-1',
    })

    expect(screen.getByRole('radio', { name: 'Hypertrophie' })).toBeChecked()
  })

  it('requires reps on every series', async () => {
    const user = userEvent.setup()
    const { onSave } = renderModal()

    await user.type(screen.getByLabelText('Charge série 1'), '90')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(onSave).not.toHaveBeenCalled()
    expect(
      screen.getByText('Répétitions manquantes sur une série'),
    ).toBeInTheDocument()
  })

  it('does not save with no series entered', async () => {
    const user = userEvent.setup()
    const { onSave } = renderModal()

    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByText('Ajoute au moins une série')).toBeInTheDocument()
  })

  it('stays open after saving so several exercises can be logged, then closes on Terminer', async () => {
    const user = userEvent.setup()
    const { onSave, onClose } = renderModal()

    // First exercise (defaults to ex-1).
    await user.type(screen.getByLabelText('Charge série 1'), '80')
    await user.type(screen.getByLabelText('Répétitions série 1'), '8')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))

    // Modal is still open, showing the saved hint and relabelled buttons.
    expect(
      screen.getByText(/Développé couché enregistré/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Ajouter cet exercice' }),
    ).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()

    // Second exercise on the same date.
    await user.selectOptions(screen.getByRole('combobox'), 'ex-2')
    await user.type(screen.getByLabelText('Charge série 1'), '100')
    await user.type(screen.getByLabelText('Répétitions série 1'), '5')
    await user.click(screen.getByRole('button', { name: 'Ajouter cet exercice' }))

    expect(onSave).toHaveBeenCalledTimes(2)
    expect(onSave.mock.calls[1][0].exerciseId).toBe('ex-2')
    expect(onSave.mock.calls[1][0].series).toEqual([
      { max_load_kg: 100, reps: 5, notes: null },
    ])
    // Both saves share the same date (one session).
    expect(onSave.mock.calls[0][0].date).toBe(onSave.mock.calls[1][0].date)

    await user.click(screen.getByRole('button', { name: 'Terminer' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('opens on the given exercise and prefills its series for editing', () => {
    const existing: WorkoutSet[] = [
      {
        id: 's1',
        user_id: 'user-1',
        exercise_id: 'ex-2',
        date: '2026-07-10',
        set_number: 1,
        max_load_kg: 100,
        reps: 5,
        training_type: 'force',
        notes: null,
        created_at: '2026-07-10T00:00:00Z',
      },
    ]
    renderModal({
      sets: existing,
      initialDate: '2026-07-10',
      initialExerciseId: 'ex-2',
    })

    expect(screen.getByRole('combobox')).toHaveValue('ex-2')
    expect(screen.getByLabelText('Charge série 1')).toHaveValue(100)
    expect(screen.getByLabelText('Répétitions série 1')).toHaveValue(5)
    expect(screen.getByText('Modifier la séance')).toBeInTheDocument()
  })

  it('prefills existing series for an exercise/date', () => {
    const existing: WorkoutSet[] = [
      {
        id: 's1',
        user_id: 'user-1',
        exercise_id: 'ex-1',
        date: '2026-07-10',
        set_number: 1,
        max_load_kg: 82.5,
        reps: 6,
        training_type: 'force',
        notes: null,
        created_at: '2026-07-10T00:00:00Z',
      },
    ]
    renderModal({ sets: existing, initialDate: '2026-07-10' })

    expect(screen.getByLabelText('Charge série 1')).toHaveValue(82.5)
    expect(screen.getByLabelText('Répétitions série 1')).toHaveValue(6)
    expect(
      screen.getByText(/séance existe déjà pour cet exercice/),
    ).toBeInTheDocument()
  })
})
