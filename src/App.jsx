import { useState } from 'react'

const FEVER = 38, CAP = 74, START = 20
const rnd = (a, b) => a + Math.random() * (b - a)

function seedPatient(id, room) {
  const a = Math.ceil(rnd(1, 10)), c = Math.floor(rnd(0, 6)), t = {}, v = {}
  for (let i = a; i >= 1; i--) t[START - i] = +(i <= c ? rnd(36.5, 37.5) : rnd(38, 40)).toFixed(1)
  if (Math.random() < 0.3) { t[START] = +rnd(36.5, 40).toFixed(1); if (Math.random() < 0.5) v[START] = 1 }
  return { id, name: 'Patient ' + id, room, t, v, status: 'admitted' }
}
const initial = () => [
  ...Array.from({ length: CAP }, (_, i) => seedPatient(i + 1, i + 1)),
  ...Array.from({ length: 20 }, (_, i) => ({ id: 100 + i, status: 'discharged', t: {}, v: {} })),
  ...Array.from({ length: 3 }, (_, i) => ({ id: 200 + i, status: 'deceased', t: {}, v: {} })),
]

export default function App() {
  const [role, setRole] = useState('nurse')
  const [day, setDay] = useState(START)
  const [pts, setPts] = useState(initial)
  const [onlyPending, setOnlyPending] = useState(false)
  const [msg, setMsg] = useState('')
  const [newName, setNewName] = useState('')

  const toast = m => { setMsg(m); setTimeout(() => setMsg(''), 2500) }
  const update = (id, fn) => setPts(ps => ps.map(p => (p.id === id ? fn(p) : p)))
  const active = pts.filter(p => p.status === 'admitted')

  const ready = p => {
    const end = p.t[day] !== undefined ? day : day - 1
    return [0, 1, 2].every(i => p.t[end - i] !== undefined && p.t[end - i] < FEVER)
  }
  const trend = p => [2, 1, 0].map(i => p.t[day - i] ?? '–').join(' · ')

  function saveTemp(p, val) {
    const v = parseFloat(val)
    if (p.t[day] !== undefined) return toast('Already measured today')
    if (isNaN(v) || v < 34 || v > 43) return toast('Enter a valid temperature (34–43 °C)')
    update(p.id, x => ({ ...x, t: { ...x.t, [day]: v } }))
    toast(v >= FEVER ? 'Fever recorded' : 'Temperature saved')
  }
  function visit(p) {
    if (p.t[day] === undefined) return toast('Temperature not taken yet')
    update(p.id, x => ({ ...x, v: { ...x.v, [day]: 1 } }))
  }
  function discharge(p) {
    if (!ready(p)) return toast('Not eligible: needs 3 fever-free days')
    update(p.id, x => ({ ...x, status: 'discharged', room: null }))
  }
  function death(p) {
    if (!confirm('Record death for ' + p.name + '?')) return
    update(p.id, x => ({ ...x, status: 'deceased', room: null }))
  }
  function admit() {
    if (!newName.trim()) return toast('Enter a name')
    const used = active.map(p => p.room); let r = 1
    while (used.includes(r)) r++
    if (r > CAP) return toast('No free rooms')
    setPts(ps => [...ps, { id: Date.now(), name: newName, room: r, t: {}, v: {}, status: 'admitted' }])
    setNewName(''); toast('Admitted to room ' + r)
  }

  const Status = ({ p }) => {
    const t = p.t[day]
    return <>
      {t === undefined ? <span className="tag a">Temp pending</span> : <span className={'tag ' + (t >= FEVER ? 'r' : 'g')}>{t}°C</span>}{' '}
      {p.v[day] ? <span className="tag g">Seen</span> : <span className="tag m">Not seen</span>}
    </>
  }

  const Nurse = () => {
    const pending = active.filter(p => p.t[day] === undefined)
    const list = onlyPending ? pending : active
    return <>
      <div className="stats">
        <div className="stat"><b>{pending.length}</b>Temps pending today</div>
        <div className="stat"><b>{active.length - pending.length}</b>Done today</div>
      </div>
      <p><button onClick={() => setOnlyPending(false)}>All</button> <button onClick={() => setOnlyPending(true)}>Pending only</button></p>
      {list.map(p => <NurseRow key={p.id} p={p} />)}
    </>
  }
  const NurseRow = ({ p }) => {
    const [val, setVal] = useState('')
    return <div className="row">
      <div className="n"><b>Room {p.room}</b> {p.name}<div className="mut">Last 3 days: {trend(p)}</div></div>
      <Status p={p} />
      {p.t[day] === undefined
        ? <><input type="number" step="0.1" placeholder="°C" style={{ width: 80 }} value={val} onChange={e => setVal(e.target.value)} />
            <button className="p" onClick={() => saveTemp(p, val)}>Save</button></>
        : <span className="mut">Recorded ✓</span>}
    </div>
  }

  const Doctor = () => {
    const list = [...active].sort((a, b) => (b.t[day] >= FEVER) - (a.t[day] >= FEVER))
    const todo = list.filter(p => !p.v[day])
    return <>
      <div className="stats">
        <div className="stat"><b>{todo.length}</b>Visits remaining</div>
        <div className="stat"><b>{todo.filter(p => p.t[day] !== undefined).length}</b>Ready to visit</div>
        <div className="stat"><b>{active.filter(ready).length}</b>Meet discharge criteria</div>
      </div>
      {list.map(p => <div className="row" key={p.id}>
        <div className="n"><b>Room {p.room}</b> {p.name}<div className="mut">Last 3 days: {trend(p)}</div></div>
        <Status p={p} />{ready(p) && <span className="tag g">3 days fever-free</span>}
        <button className="p" disabled={p.v[day] || p.t[day] === undefined} onClick={() => visit(p)}>Mark visited</button>
        <button className="d" onClick={() => death(p)}>Record death</button>
      </div>)}
    </>
  }

  const Admin = () => {
    const dead = pts.filter(p => p.status === 'deceased').length
    const disc = pts.filter(p => p.status === 'discharged').length
    const total = dead + disc, mr = total ? (dead / total) * 100 : 0
    const rd = active.filter(ready)
    return <>
      {mr > 15 && <div className="warn">⚠ Mortality rate {mr.toFixed(1)}% is above the 15% benchmark</div>}
      <div className="stats">
        <div className="stat"><b>{active.length}/{CAP}</b>Rooms occupied</div>
        <div className="stat"><b>{mr.toFixed(1)}%</b>Mortality (target ≤15%)</div>
        <div className="stat"><b>{(100 - mr).toFixed(1)}%</b>Success (target ≥85%)</div>
        <div className="stat"><b>{disc}</b>Discharged · {dead} deceased</div>
      </div>
      <h3>Ready for discharge ({rd.length})</h3>
      {rd.length === 0 && <p className="mut">None right now.</p>}
      {rd.map(p => <div className="row" key={p.id}>
        <div className="n"><b>Room {p.room}</b> {p.name}<div className="mut">{trend(p)}</div></div>
        <button className="p" onClick={() => discharge(p)}>Discharge</button>
      </div>)}
      <h3>Admit new patient</h3>
      <div className="row">
        <input placeholder="Patient name" value={newName} onChange={e => setNewName(e.target.value)} />
        <button className="p" disabled={active.length >= CAP} onClick={admit}>{active.length >= CAP ? 'No free rooms' : 'Admit'}</button>
      </div>
    </>
  }

  return <>
    <header>
      <h1>🏥 Ward Tracker · Day {day - START + 1}</h1>
      <div>
        {[['nurse', '👩‍⚕️ Nurse'], ['doctor', '🩺 Doctor'], ['admin', '🗂 Admin']].map(([r, l]) =>
          <button key={r} className={role === r ? 'on' : ''} onClick={() => setRole(r)}>{l}</button>)}
      </div>
      <button onClick={() => setDay(d => d + 1)}>Next day ⏭ (demo)</button>
    </header>
    <main>{role === 'nurse' ? <Nurse /> : role === 'doctor' ? <Doctor /> : <Admin />}</main>
    {msg && <div style={{ position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', background: '#1a1d21', color: '#fff', padding: '8px 14px', borderRadius: 8 }}>{msg}</div>}
  </>
}
