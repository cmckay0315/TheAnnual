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
  useEffect(() => { api.checkPin(getPin()).then(setOk) }, [])
  if (ok === null) return null
  if (ok) return <>{children}</>
  const submit = async () => {
    if (await api.checkPin(pin)) { setPin(pin); setOk(true) } else setErr('Wrong PIN.')
  }
  return (
    <Card className="space-y-3 p-5">
      <p className="font-semibold">Commissioner PIN</p>
      <Input aria-label="Commissioner PIN" type="password" inputMode="numeric" value={pin} onChange={e => setPinText(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} />
      {err && <p className="text-sm text-destructive">{err}</p>}
      <Button className="w-full" onClick={submit}>Sign in</Button>
    </Card>
  )
}
