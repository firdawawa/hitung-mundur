import { useState, type FormEvent } from 'react'
import { DAY_NAMES, WEEK, dayIndex, isIsoDate, isoOf, shortDateYear } from '../dates'
import { checkTarget, ruleText, targetTitle, viewOf, type Rule, type Target, type TargetErrors } from '../countdown'
import { Bar, DeleteButton, MissingHolidays, clockText } from '../parts'
import { goBack } from '../router'
import { blankRule, blankTarget } from '../store'

const PRESETS: [string, number[]][] = [
  ['Semua hari', [0, 1, 2, 3, 4, 5, 6]],
  ['Senin–Jumat', [1, 2, 3, 4, 5]],
  ['Senin–Kamis', [1, 2, 3, 4]],
  ['Akhir pekan', [0, 6]],
]

type Props = {
  mode: 'rule' | 'target'
  rule?: Rule
  target?: Target
  targets: Target[]
  now: number
  today: number
  onSaveRule: (rule: Rule, newTarget: Target | null) => void
  onSaveTarget: (target: Target) => void
  onDeleteTarget: (id: string) => void
}

export function Editor({ mode, targets, now, today, onSaveRule, onSaveTarget, onDeleteTarget, ...initial }: Props) {
  const [target, setTargetState] = useState<Target>(() => initial.target ?? blankTarget(isoOf(today)))
  const [rule, setRuleState] = useState<Rule>(() => initial.rule ?? blankRule(initial.target?.id))
  const [extra, setExtra] = useState('')
  const [errors, setErrors] = useState<TargetErrors & { days?: string }>({})
  const onlyTarget = mode === 'target'
  const editsTarget = onlyTarget || !target.id

  const setTarget = (patch: Partial<Target>) => {
    setTargetState((t) => ({ ...t, ...patch }))
    setErrors({})
  }
  const setRule = (patch: Partial<Rule>) => {
    setRuleState((r) => ({ ...r, ...patch }))
    setErrors({})
  }
  const withExtra = (list: string[]) => (isIsoDate(extra) && !list.includes(extra) ? [...list, extra].sort() : list)
  const addExtra = () => {
    setRule({ skipDates: withExtra(rule.skipDates) })
    setExtra('')
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found: typeof errors = editsTarget ? checkTarget(target, today) : {}
    if (!onlyTarget && !rule.days.length) found.days = 'Pilih minimal satu hari untuk dihitung.'
    setErrors(found)
    const first = found.date ? 'target-date' : found.start ? 'target-start' : found.days ? 'day-1' : ''
    if (first) {
      document.getElementById(first)?.focus()
      return
    }
    const cleanTarget = { ...target, name: target.name.trim() }
    if (onlyTarget) return onSaveTarget(cleanTarget)
    // Nama kosong dibiarkan kosong supaya tampilannya selalu mengikuti aturan.
    // Tanggal yang sudah diisi tapi belum ditekan "Tambah tanggal" tetap ikut disimpan.
    const done = { ...rule, targetId: target.id, skipDates: withExtra(rule.skipDates) }
    onSaveRule({ ...done, name: rule.name.trim() }, target.id ? null : cleanTarget)
  }

  const ready = !Object.keys(checkTarget(target, today)).length || (!editsTarget && !!target.date)
  const preview = ready ? viewOf(rule, target, now) : null
  const heading = onlyTarget ? 'Edit target' : rule.id ? 'Edit countdown' : 'Buat countdown baru'

  return (
    <>
      <h1 className="lead">{heading}</h1>
      <div className="form-columns">
        <form className="form" onSubmit={submit} noValidate>
          <section className="fields" aria-label="Target">
            <h2>Target</h2>
            {!onlyTarget && targets.length > 0 && (
              <div className="chips" role="group" aria-label="Pilih target">
                {targets.map((t) => (
                  <button type="button" className="btn chip" key={t.id} aria-pressed={target.id === t.id} onClick={() => setTarget(t)}>
                    {targetTitle(t)}
                  </button>
                ))}
                <button
                  type="button" className="btn chip" aria-pressed={!target.id}
                  onClick={() => target.id && setTarget(blankTarget(isoOf(today)))}
                >
                  Target baru
                </button>
              </div>
            )}
            {editsTarget && (
              <>
                <label className="field">
                  Nama target
                  <input type="text" value={target.name} maxLength={80} placeholder="Boleh dikosongkan" onChange={(e) => setTarget({ name: e.target.value })} />
                </label>
                <div className="pair">
                  <label className="field grow-2">
                    Tanggal target
                    <input
                      id="target-date" type="date" value={target.date} aria-invalid={!!errors.date} aria-describedby={errors.date ? 'err-date' : undefined}
                      onChange={(e) => setTarget({ date: e.target.value })}
                    />
                  </label>
                  <label className="field grow-1">
                    Jam
                    <input type="time" value={target.time} onChange={(e) => setTarget({ time: e.target.value || '00:00' })} />
                  </label>
                </div>
                {errors.date && <p className="error" role="alert" id="err-date">{errors.date}</p>}
                <fieldset>
                  <legend>Mulai menghitung sejak</legend>
                  <label className="check">
                    <input type="radio" name="start" checked={!target.custom} onChange={() => setTarget({ custom: false })} />
                    Tanggal dibuat, {shortDateYear(dayIndex(target.created))}
                  </label>
                  <label className="check">
                    <input type="radio" name="start" checked={target.custom} onChange={() => setTarget({ custom: true, start: target.start || target.created })} />
                    Tanggal lain
                  </label>
                  {target.custom && (
                    <input
                      id="target-start" className="start-date" type="date" aria-label="Tanggal mulai" value={target.start} max={isoOf(today)}
                      aria-invalid={!!errors.start} aria-describedby={errors.start ? 'err-start' : undefined}
                      onChange={(e) => setTarget({ start: e.target.value })}
                    />
                  )}
                  {errors.start && <p className="error" role="alert" id="err-start">{errors.start}</p>}
                  <p className="small muted">Hanya memengaruhi progres, bukan sisa waktu.</p>
                </fieldset>
              </>
            )}
          </section>

          {!onlyTarget && (
            <section className="fields" aria-label="Aturan hitungan">
              <h2>Aturan hitungan</h2>
              <label className="field">
                Nama countdown
                <input type="text" value={rule.name} maxLength={80} placeholder={ruleText(rule)} onChange={(e) => setRule({ name: e.target.value })} />
              </label>
              <fieldset aria-describedby={errors.days ? 'err-days' : undefined}>
                <legend>Hari yang dihitung</legend>
                <div className="days-grid">
                  {WEEK.map((d) => {
                    const on = rule.days.includes(d)
                    return (
                      <button
                        type="button" className="btn chip day" key={d} id={`day-${d}`} aria-pressed={on} aria-label={DAY_NAMES[d]}
                        onClick={() => setRule({ days: on ? rule.days.filter((x) => x !== d) : [...rule.days, d] })}
                      >
                        {DAY_NAMES[d].slice(0, 3)}
                      </button>
                    )
                  })}
                </div>
                <div className="presets">
                                    {PRESETS.map(([label, days]) => (
                    <button type="button" className="text-btn" key={label} onClick={() => setRule({ days })}>{label}</button>
                  ))}
                </div>
                {errors.days && <p className="error" role="alert" id="err-days">{errors.days}</p>}
              </fieldset>
              <fieldset>
                <legend>Kurangi dengan</legend>
                <label className="check">
                  <input type="checkbox" checked={rule.skipNational} onChange={(e) => setRule({ skipNational: e.target.checked })} />
                  Libur nasional
                </label>
                <label className="check">
                  <input type="checkbox" checked={rule.skipJoint} onChange={(e) => setRule({ skipJoint: e.target.checked })} />
                  Cuti bersama
                </label>
                <div className="extra">
                  <label className="field light">
                    Tanggal lain, misalnya cuti pribadi
                    <input
                      type="date" value={extra} onChange={(e) => setExtra(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return
                        e.preventDefault()
                        addExtra()
                      }}
                    />
                  </label>
                  <button type="button" className="btn" onClick={addExtra}>Tambah</button>
                </div>
                {rule.skipDates.length > 0 && (
                  <div className="chips dates">
                    {rule.skipDates.map((d) => (
                      <button
                        type="button" className="date-chip" key={d} aria-label={`Hapus tanggal ${shortDateYear(dayIndex(d))}`}
                        onClick={() => setRule({ skipDates: rule.skipDates.filter((x) => x !== d) })}
                      >
                        {shortDateYear(dayIndex(d))} <b aria-hidden="true">×</b>
                      </button>
                    ))}
                  </div>
                )}
              </fieldset>
              <label className="check">
                <input type="checkbox" checked={rule.pinned} onChange={(e) => setRule({ pinned: e.target.checked })} />
                Pin ke Beranda
              </label>
            </section>
          )}

          <div className="actions">
            <button type="submit" className="btn primary">{onlyTarget ? 'Simpan target' : 'Simpan countdown'}</button>
            <button type="button" className="text-btn" onClick={goBack}>Batal</button>
            {onlyTarget && (
              <DeleteButton label="Hapus target" confirm="Yakin? Semua countdown-nya ikut terhapus" onDelete={() => onDeleteTarget(target.id)} />
            )}
          </div>
        </form>

        <section className="preview" aria-label="Pratinjau">
          {!preview && <p className="muted">Isi tanggal target untuk melihat hitungannya.</p>}
          {preview && (
            <>
              <p className="muted">{targetTitle(target)}</p>
              <div className="preview-days"><b>{preview.d}</b> hari</div>
              <p className="muted">{preview.running ? clockText(preview) : preview.status}</p>
              <Bar percent={preview.percent} />
              <p className="small muted">{preview.percent}% lewat dari total {preview.totalText}</p>
              {preview.missingHolidays && <MissingHolidays />}
            </>
          )}
        </section>
      </div>
    </>
  )
}
