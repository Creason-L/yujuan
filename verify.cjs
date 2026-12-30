'use strict'
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const read = path => readFileSync(join(__dirname,path),'utf8')
const html = read('index.html')
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
assert.equal(scripts.length,1)
assert.doesNotMatch(html, /<script\b[^>]*\bsrc=|<link\b|@import\b|\bfetch\s*\(/i)
assert.match(html,/default-src 'none'/)

// Minimal DOM for the inline script. No browser, network or downloads required.
const ids = new Map()
class Element {
  constructor(tag) {
    this.tag = tag
    this.children = []
    this.style = {setProperty(key,value) {this[key] = value}}
  }
  set id(key) { ids.set(key,this) }
  get textContent() { return this.children.map(c=>c instanceof Element?c.textContent:String(c)).join('') }
  set textContent(v) { this.replaceChildren(String(v)) }
  get valueAsNumber() { return Number(this.value) }
  setAttribute(k,v) { this[k]=v }
  append(...items) {
    this.children.push(...items)
    for (const c of items) if (c instanceof Element) c.parentNode=this
  }
  replaceChildren(...items) { this.children=[]; this.append(...items) }
  add(option) { this.append(option) }
  click() { if (!this.disabled) return this.onclick() }
}
for (const [,tag,id] of html.matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"/g)) {
  const node = new Element(tag)
  node.id = id
  node.parentNode = new Element('section')
}
const $ = id => {
  assert.ok(ids.has(id),'Missing element '+id)
  return ids.get(id)
}
const document = {getElementById:$,createElement:tag=>new Element(tag)}
const downloads = []
// Node has no XML DOM. Stop at the decoded XML boundary and compare the exact text.
class XmlCapture {
  parseFromString(xml) { return {xml,querySelector:()=>null} }
}
const start = new Function('DOMParser','document','Option','confirm','capture',scripts[0][1]+
  '\ndownload = capture; return {demo,solve,planRows,csvCell,sliceXML,get current(){return latest}}')
const app = start(XmlCapture,document,class Option {},()=>true,(name,body)=>downloads.push({name,body}))
const {demo,solve,csvCell} = app

function check(s,n,g) {
  const r = solve(s)
  assert.equal(r.limited,false)
  assert.equal(r.count,n)
  assert.equal(r.goal[0].add || 0,g*100)
  for (const run of [...r.current,...r.goal]) {
    const used = run.rolls.map(()=>0)
    run.jobs.forEach((job,i)=>{
      assert.ok(run.rolls[run.assigned[i]])
      used[run.assigned[i]] += job.g
    })
    used.forEach((v,i)=>assert.ok(v<=run.rolls[i].cap))
  }
}

// Independent enumeration. A whole job goes to A, B or a single extra roll.
function extra(a,b,jobs) {
  if (!jobs.length) return 0
  const [v,...rest] = jobs
  return Math.min(v+extra(a,b,rest),a>=v?extra(a-v,b,rest):Infinity,
                  b>=v?extra(a,b-v,rest):Infinity)
}

function exhaustive() {
  const p = JSON.parse(read('examples/split.json'))
  check(p,0,65)
  p.spools[0].gross = 65
  check(p,1,0)
  let cases = 0
  for(let a=0;a<=8;a++) for(let b=0;b<=8;b++)
  for(let x=1;x<=5;x++) for(let y=1;y<=5;y++) {
    p.spools[0].gross=a+5
    p.spools[1].gross=b+5
    p.plates=[{name:'X',g:[x]},{name:'Y',g:[y]}]
    let n=0
    for(p.qty=1;p.qty<=3;p.qty++) {
      const g=extra(a,b,Array(p.qty).fill([x,y]).flat())
      if(!g) n=p.qty
      check(p,n,g?g+5:0)
      cases++
    }
  }
  assert.equal(cases,6075)
  console.log('PASS',cases,'exhaustive comparisons and roll capacity checks')
}

async function main() {
  check(demo(),2,65)
  assert.match($('hero').textContent,/2 \/ 3 套/)
  assert.match($('overall').textContent,/303 g/)
  assert.deepEqual(app.current.groups.map(g=>g.need),[18000,9300,3000])
  assert.equal($('list').children.length,7)
  $('csv').click()
  assert.equal(downloads.pop().body.split('\r\n').length,7)
  $('switches').children[1].click()
  assert.equal($('list').children.length,10)
  $('csv').click()
  const csv = downloads.pop().body
  assert.ok(csv.startsWith('\uFEFF'))
  assert.equal(csv.split('\r\n').length,10)
  assert.match(csv,/补卷/)
  assert.equal(csvCell('=X'),'"\'=X"')
  assert.equal(csvCell('a"b'),'"a""b"')
  const gross = $('stocks').children[1].children[2].children[0]
  gross.value = '345'
  gross.oninput()
  assert.equal(app.current.count,3)
  $('save').click()
  const saved = downloads.pop().body
  assert.equal(JSON.parse(saved).spools[0].gross,345)
  $('sample').click()
  assert.equal(app.current.count,2)
  $('project').files=[new File([saved],'saved.json')]
  await $('project').onchange()
  assert.equal(app.current.count,3)
  $('project').files=[new File([read('examples/split.json')],'split.json')]
  await $('project').onchange()
  assert.equal(app.current.count,0)
  assert.equal($('csv').disabled,true)
  for (const bad of [{qty:31},{qty:0},{reserve:-1},{reserve:0.015},{plates:[]}])
    assert.throws(()=>solve({...demo(),...bad}))
  console.log('PASS startup, plans, CSV content, live weights, JSON round-trip and invalid inputs')
  const expected = '<config><plate><filament id="1" type="PLA" color="#3280CA" used_g="15.002"/><filament id="2" type="PETG" color="#072322FF" used_g="2.2"/></plate></config>'
  for (const method of ['stored','deflate']) {
    const path = join(__dirname,'examples',method+'.gcode.3mf')
    const bytes = readFileSync(path)
    const doc = await app.sliceXML(new Blob([bytes]))
    assert.equal(doc.xml, expected)
    const pos = bytes.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]))
    assert.ok(pos>0)
    bytes[pos+16] ^= 1
    await assert.rejects(app.sliceXML(new Blob([bytes])),/校验失败/)
  }
  await assert.rejects(app.sliceXML(new Blob(['broken'])),/标准 3MF/)
  console.log('PASS stored and Deflate summary extraction, CRC and invalid ZIP rejection')
  exhaustive()
}
main().catch(err=>{console.error(err); process.exitCode=1})
