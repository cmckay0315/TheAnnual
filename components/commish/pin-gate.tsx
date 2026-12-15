'use client'

import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api, getPin, setPin } from '@/lib/client'

// Shows children once this phone has the right commissioner PIN.
export function PinGate({ children }: { children: React.ReactNode }) {
  const [ok, setOk] = useState<boolean | null>(null)
  const [pin, setPinText] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => { api.checkPin(getPin()).then(r => setOk(r.ok)) }, [])
  if (ok === null) return null
  if (ok) return <>{children}</>
  const submit = async () => {
    const r = await api.checkPin(pin.trim())
    if (r.ok) { setPin(pin.trim()); setOk(true) }
    else setErr(r.noPin ? 'No PIN set on the server yet. Add COMMISSIONER_PIN in Firebase and wait for the new build.' : 'Wrong PIN.')
  }
  return (
    <Card className="space-y-3 p-5">
      <p className="font-semibold">Commissioner PIN</p>
      <Input aria-label="Commissioner PIN" type="password" autoCapitalize="off" autoCorrect="off" value={pin} onChange={e => setPinText(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} />
      {err && <p className="text-sm text-destructive">{err}</p>}
      <Button className="w-full" onClick={submit}>Sign in</Button>
    </Card>
  )
}
