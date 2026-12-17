'use client'
import { useFormState, useFormStatus } from 'react-dom'
import { setPassword } from './actions'

function Submit() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className="btn btn-primary btn-lg w-full justify-center">
      {pending ? 'Saving…' : 'Save password'}
    </button>
  )
}

export default function AccountPage() {
  const [state, action] = useFormState(setPassword, { error: '', done: false })

  return (
    <div className="card p-6 max-w-sm mx-auto">
      <h1 className="text-base font-semibold mb-4">Set your password</h1>
      <form action={action}>
        <input type="hidden" name="username" autoComplete="username" value="roofandrendercleaningco@gmail.com" readOnly />
        <div className="field">
          <label htmlFor="password">New password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
        </div>
        <div className="field">
          <label htmlFor="confirm">Repeat password</label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
        </div>
        {state.error && <p className="text-xs text-red-600 mb-3 bg-red-50 px-3 py-2 rounded-lg">{state.error}</p>}
        {state.done && <p className="text-xs text-teal mb-3">Password saved. Use it next time you sign in.</p>}
        <Submit />
      </form>
    </div>
  )
}
