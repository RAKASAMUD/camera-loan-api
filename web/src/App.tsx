import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Camera,
  CalendarDays,
  Database,
  PackageCheck,
  Plus,
  RotateCcw,
  Trash2,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '@/components/base-ui/badge'
import { Button } from '@/components/base-ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/base-ui/card'
import { Input } from '@/components/base-ui/input'
import { Label } from '@/components/base-ui/label'
import { Toaster } from '@/components/base-ui/sonner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/base-ui/table'

type Status = 'BORROWED' | 'RETURNED'
type Loan = {
  id: number
  camera_name: string
  borrower_name: string
  loan_date: string
  due_date: string
  status: Status
}
type Health = 'checking' | 'ok' | 'down'

const isoDate = (offsetDays = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

const shortDate = (v: string) =>
  new Date(v.slice(0, 10) + 'T00:00:00').toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json' },
  })
  if (res.status === 204) return undefined as T
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`)
  return body as T
}

export default function App() {
  const [loans, setLoans] = useState<Loan[]>([])
  const [health, setHealth] = useState<Health>('checking')
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    camera_name: '',
    borrower_name: '',
    loan_date: isoDate(0),
    due_date: isoDate(7),
  })

  const refresh = useCallback(async () => {
    try {
      await api('/health')
      setHealth('ok')
      setLoans(await api<Loan[]>('/loans'))
    } catch (e) {
      setHealth('down')
      toast.error('Tidak bisa memuat data', { description: (e as Error).message })
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const borrowed = useMemo(() => loans.filter((l) => l.status === 'BORROWED').length, [loans])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const created = await api<Loan>('/loans', { method: 'POST', body: JSON.stringify(form) })
      toast.success('Peminjaman ditambahkan', {
        description: `${created.camera_name} dipinjam ${created.borrower_name} (id ${created.id})`,
      })
      setForm({ ...form, camera_name: '', borrower_name: '' })
      await refresh()
    } catch (err) {
      toast.error('Gagal menambah peminjaman', { description: (err as Error).message })
    } finally {
      setSaving(false)
    }
  }

  async function markReturned(loan: Loan) {
    try {
      await api(`/loans/${loan.id}`, { method: 'PUT', body: JSON.stringify({ status: 'RETURNED' }) })
      toast.success('Status diubah menjadi Dikembalikan', { description: `${loan.camera_name} (id ${loan.id})` })
      await refresh()
    } catch (err) {
      toast.error('Gagal mengubah status', { description: (err as Error).message })
    }
  }

  async function remove(loan: Loan) {
    try {
      await api(`/loans/${loan.id}`, { method: 'DELETE' })
      toast.success('Peminjaman dihapus', { description: `${loan.camera_name} (id ${loan.id})` })
      await refresh()
    } catch (err) {
      toast.error('Gagal menghapus', { description: (err as Error).message })
    }
  }

  const field = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value }),
  })

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-white/15">
              <Camera className="size-6" aria-hidden />
            </span>
            <div>
              <h1 className="text-xl font-semibold leading-tight">Peminjaman Kamera</h1>
              <p className="text-sm text-primary-foreground/80">Camera Loan API di AWS EC2 dan RDS MySQL</p>
            </div>
          </div>
          <div
            className="flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm"
            role="status"
            aria-live="polite"
          >
            <Database className="size-4" aria-hidden />
            <span>
              Database:{' '}
              <strong>
                {health === 'ok' ? 'terhubung' : health === 'down' ? 'tidak terhubung' : 'memeriksa...'}
              </strong>
            </span>
            <span
              className={`size-2.5 rounded-full ${
                health === 'ok' ? 'bg-emerald-300' : health === 'down' ? 'bg-red-300' : 'bg-white/60'
              }`}
              aria-hidden
            />
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-6 py-8 xl:grid-cols-[22rem_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-primary">Tambah peminjaman</CardTitle>
            <CardDescription>Catat kamera yang keluar dari studio.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="grid gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="camera">Kamera</Label>
                <div className="relative">
                  <Camera className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input id="camera" required placeholder="Canon EOS 200D" className="pl-8" {...field('camera_name')} />
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="borrower">Peminjam</Label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input id="borrower" required placeholder="Nama peminjam" className="pl-8" {...field('borrower_name')} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="loan_date">Tanggal pinjam</Label>
                  <Input id="loan_date" type="date" required {...field('loan_date')} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="due_date">Batas kembali</Label>
                  <Input id="due_date" type="date" required {...field('due_date')} />
                </div>
              </div>
              <Button
                type="submit"
                size="lg"
                disabled={saving}
                className="bg-cta font-semibold text-cta-foreground hover:bg-cta/85"
              >
                <Plus aria-hidden />
                {saving ? 'Menyimpan...' : 'Tambah peminjaman'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <section aria-labelledby="daftar" className="grid h-fit gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="daftar" className="text-lg font-semibold text-primary">
                Daftar peminjaman
              </h2>
              <p className="text-sm text-muted-foreground">Data tersimpan di RDS MySQL, bukan di server aplikasi.</p>
            </div>
            <div className="flex gap-2 text-sm">
              <Badge variant="secondary" className="gap-1.5 px-3 py-1">
                <CalendarDays className="size-3.5" aria-hidden />
                {borrowed} dipinjam
              </Badge>
              <Badge variant="secondary" className="gap-1.5 px-3 py-1">
                <PackageCheck className="size-3.5" aria-hidden />
                {loans.length - borrowed} dikembalikan
              </Badge>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/60">
                  <TableHead className="w-12 text-secondary-foreground">ID</TableHead>
                  <TableHead className="text-secondary-foreground">Kamera</TableHead>
                  <TableHead className="text-secondary-foreground">Peminjam</TableHead>
                  <TableHead className="text-secondary-foreground">Pinjam</TableHead>
                  <TableHead className="text-secondary-foreground">Batas kembali</TableHead>
                  <TableHead className="text-secondary-foreground">Status</TableHead>
                  <TableHead className="text-right text-secondary-foreground">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loans.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                      Belum ada peminjaman. Isi formulir di sebelah kiri untuk menambah.
                    </TableCell>
                  </TableRow>
                )}
                {loans.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="text-muted-foreground">{l.id}</TableCell>
                    <TableCell className="font-medium">{l.camera_name}</TableCell>
                    <TableCell>{l.borrower_name}</TableCell>
                    <TableCell>{shortDate(l.loan_date)}</TableCell>
                    <TableCell>{shortDate(l.due_date)}</TableCell>
                    <TableCell>
                      {l.status === 'BORROWED' ? (
                        <Badge className="bg-primary/10 text-primary hover:bg-primary/10">Dipinjam</Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">
                          Dikembalikan
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={l.status === 'RETURNED'}
                          onClick={() => markReturned(l)}
                          aria-label={`Kembalikan ${l.camera_name}`}
                        >
                          <RotateCcw aria-hidden />
                          Kembalikan
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => remove(l)}
                          aria-label={`Hapus ${l.camera_name}`}
                        >
                          <Trash2 aria-hidden />
                          Hapus
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      </main>
      <Toaster theme="light" position="top-right" richColors />
    </div>
  )
}
