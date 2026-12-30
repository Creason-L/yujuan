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
const captions = []
for(const [,tag,attrs,en,zh] of html.matchAll(/<(\w+)([^>]*?) data-en="([^"]+)">([^<]*)<\x2f\1>/g)){
  const id = attrs.match(/id="([^"]+)"/)?.[1]
  const node = id ? $(id) : new Element(tag)
  node.dataset = {en}
  node.original = zh
  node.textContent = zh
  captions.push(node)
}
assert.ok(captions.length>=20)
const document = {getElementById:$,createElement:tag=>new Element(tag),documentElement:{},
  querySelectorAll:selector=>{assert.equal(selector,'[data-en]');return captions}}
const memory = new Map()
const storage = {getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)}
const downloads = []
// Node has no XML DOM. This adapter only supports the two simple test fixtures.
// Check their exact XML separately and leave general XML parsing to browser tests.
class XmlCapture {
  parseFromString(xml) {
    const plates = [...xml.matchAll(/<plate>(.*?)<\/plate>/gs)].map(([,body])=>{
      const filaments = [...body.matchAll(/<filament (.*?)\/>/gs)].map(([,attrs])=>{
        const fields = Object.fromEntries([...attrs.matchAll(/(\w+)="([^"]*)"/g)].map(m=>m.slice(1)))
        return {getAttribute:key=>fields[key]}
      })
      return {querySelectorAll:tag=>tag==='filament'?filaments:[]}
    })
    return {xml,querySelector:()=>null,querySelectorAll:tag=>tag==='plate'?plates:[]}
  }
}
const start = new Function('localStorage','DOMParser','document','Option','confirm','capture',scripts[0][1]+
  '\ndownload = capture; return {demo,solve,planRows,csvCell,sliceXML,get current(){return latest},get state(){return state},get dirty(){return dirty}}')
const app = start(storage,XmlCapture,document,class Option {},()=>true,(name,body)=>downloads.push({name,body}))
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

async function bilingual() {
  $('sample').click()
  assert.equal(document.documentElement.lang,'zh-CN')
  assert.equal($('open').textContent,'打开项目')
  $('switches').children[1].click()
  $('langEn').click()
  assert.equal(document.documentElement.lang,'en')
  assert.equal($('langEn')['aria-pressed'],'true')
  assert.equal($('langZh')['aria-pressed'],'false')
  assert.equal($('open').textContent,'Open project')
  assert.equal($('print').textContent,'Print plan')
  assert.equal(memory.get('yujuan.language'),'en')
  for (const id of ['hero','usage','shortage','planNote','planTitle','list','stocks','leftovers','materials','plates','switches'])
    assert.doesNotMatch($(id).textContent,/[\u3400-\u9fff]/,id)
  assert.match($('hero').textContent,/2 \/ 3 sets/)
  assert.match($('hero').textContent,/65 g of Lilac PLA/)
  assert.equal($('list').children.length,10)
  assert.equal(app.dirty,false)
  $('csv').click()
  const csv=downloads.pop()
  assert.equal(csv.name,'yujuan-with-extra-spools.csv')
  assert.match(csv.body,/^\uFEFF"Set","Plate","Lilac PLA","Pine PLA","Orange PLA","Total \(g\)"/)
  assert.match(csv.body,/Extra spool 1/)
  assert.doesNotMatch(csv.body,/[\u3400-\u9fff]/)
  $('langZh').click()
  assert.equal($('list').children.length,10)
  assert.match($('planNote').textContent,/含计划补卷/)
  assert.equal($('open').textContent,'打开项目')
  const edit = (node,value)=>{node.value=value;node.oninput()}
  edit($('name'),'My 灯')
  edit($('materials').children[0].children[1],'雾紫 PLA')
  edit($('plates').children[1].children[0].children[0],'Panel 侧面')
  edit($('stocks').children[1].children[2].children[0],'345')
  $('langEn').click()
  assert.equal(app.dirty,true)
  assert.equal(app.current.count,3)
  assert.equal(app.state.name,'My 灯')
  assert.equal(app.state.spools[0].gross,345)
  assert.equal(app.state.mats[0].label,'雾紫 PLA')
  assert.equal(app.state.plates[0].name,'Panel 侧面')
  assert.equal(app.state.plates[1].name,'Base')
  $('save').click()
  const saved=downloads.pop()
  assert.equal(saved.name,'yujuan-My 灯.json')
  assert.deepEqual(JSON.parse(saved.body),app.state)
  $('langZh').click()
  $('project').files=[new File([saved.body],'saved.json')]
  await $('project').onchange()
  assert.deepEqual(app.state,JSON.parse(saved.body))
  $('langEn').click()
  assert.deepEqual(app.state,JSON.parse(saved.body))
  $('new').click()
  assert.match($('hero').textContent,/Enter filament usage for “Plate 1”/)
  $('addPlate').click()
  assert.equal(app.state.plates[1].name,'Plate 2')
  $('langZh').click()
  assert.equal(app.state.plates[1].name,'打印盘 2')
  $('langEn').click()
  edit($('qty'),'31')
  assert.match($('hero').textContent,/from 1 to 30/)
  $('project').files=[new File(['not json'],'x.json')]
  await $('project').onchange()
  assert.match($('alert').textContent,/valid JSON project/)
  await assert.rejects(app.sliceXML(new Blob(['bad'])),/standard 3MF/)
  $('project').files=[new File([read('examples/split.en.json')],'split.en.json')]
  await $('project').onchange()
  assert.equal(app.current.count,0)
  assert.equal($('hero').children[0].children[0].children[1].textContent,'0 / 1 set')
  assert.equal(app.state.plates[0].name,'Shade')
  edit($('stocks').children[1].children[2].children[0],'65')
  assert.match($('hero').textContent,/Ready to print 1 plate\./)
  assert.match($('planNote').textContent,/1 set, 1 plate$/)
  $('langZh').click()
  assert.equal(app.state.plates[0].name,'Shade')
  assert.equal(app.current.count,1)
  $('langEn').click()
  $('slices').files=['stored','deflate'].map(method=>{
    const file=method+'.gcode.3mf'
    return new File([readFileSync(join(__dirname,'examples',file))],file)
  })
  await $('slices').onchange()
  assert.match($('alert').textContent,/Imported 2 plates and 2 materials/)
  assert.deepEqual(app.state.plates.map(p=>p.g),[[15.01,2.2],[15.01,2.2]])
  assert.deepEqual(app.current.goal.map(g=>g.add),[3502,940])
  const imported=JSON.stringify(app.state)
  $('slices').files=[new File(['invalid'],'bad.3mf')]
  await $('slices').onchange()
  assert.match($('alert').textContent,/Import failed. Choose a standard 3MF archive/)
  assert.equal(JSON.stringify(app.state),imported)
  $('langZh').click()
  assert.equal(JSON.stringify(app.state),imported)
  await $('slices').onchange()
  assert.match($('alert').textContent,/导入未完成。请选择标准 3MF 压缩包/)
  console.log('PASS bilingual UI, preview, CSV, JSON, slice import, validation and preserved edits')
}

function storageChecks(){
  memory.set('yujuan.language','en')
  start(storage,XmlCapture,document,class Option {},()=>true,()=>{})
  assert.equal(document.documentElement.lang,'en')
  assert.match($('hero').textContent,/Lilac PLA/)
  // Recreate the initial Chinese HTML captions, as a new page would.
  for (const node of captions) node.textContent=node.original
  const denied=()=>{throw Error('Storage disabled')}
  start({getItem:denied,setItem:denied},XmlCapture,document,class Option {},()=>true,()=>{})
  assert.equal(document.documentElement.lang,'zh-CN')
  $('langEn').click()
  assert.match($('hero').textContent,/Lilac PLA/)
  $('langZh').click()
  assert.equal($('open').textContent,'打开项目')
  console.log('PASS language preference reload and storage-disabled fallback')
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
  await bilingual()
  exhaustive()
  storageChecks()
}
main().catch(err=>{console.error(err); process.exitCode=1})
