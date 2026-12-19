// © 2026 SIKUMI LAB — A small, self-contained .xlsx template for the item editor.
import {zipSync,unzipSync} from './zip.js?v=20261219-1';
import {columns,categoryNames,itemRows,listStamp,ITEM_LIMIT} from './bulk-items.js?v=20261219-1';

const sheetNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkgNS='http://schemas.openxmlformats.org/package/2006/relationships';
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.';
const xml=s=>new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+s);
const letters='ABCDEF';
const encode=s=>String(s).replace(/_x[\da-f]{4}_/gi,v=>'_x005F_'+v.slice(1))
  .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const cell=(ref,v,style=0)=>`<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${encode(v)}</t></is></c>`;
const row=(r,content,h=26)=>`<row r="${r}" ht="${h}" customHeight="1">${content}</row>`;
const relationships=entries=>xml(`<Relationships xmlns="${pkgNS}">${entries.map(([type,target],i)=>
  `<Relationship Id="rId${i+1}" Type="${relNS}/${type}" Target="${target}"/>`).join('')}</Relationships>`);

function styles(){
  const font=(color,size,bold=false)=>`<font>${bold?'<b/>':''}<sz val="${size}"/><color rgb="FF${color}"/><name val="Yu Gothic"/></font>`;
  const fill=color=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`;
  const xf=(fontId,fillId)=>`<xf xfId="0" fontId="${fontId}" fillId="${fillId}" borderId="0" numFmtId="49" applyNumberFormat="1" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1" indent="1" horizontal="left"/></xf>`;
  return xml(`<styleSheet xmlns="${sheetNS}">
    <fonts count="4">${font('1D3836',11)}${font('FFFFFF',15,true)}${font('FFFFFF',11,true)}${font('526562',10)}</fonts>
    <fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
    ${fill('204A43')}${fill('EFF7F4')}${fill('E3EBE9')}${fill('317668')}</fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    ${xf(1,2)}${xf(3,3)}${xf(2,5)}${xf(3,4)}${xf(0,0)}${xf(0,3)}</cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  </styleSheet>`);
}

export async function createWorkbook(content,blank=false,site=location.origin){
  const stamp=await listStamp(content,site),headers=columns(content),cats=categoryNames(content);
  const data=blank?[]:itemRows(content);
  const last=letters[headers.length-1],end=ITEM_LIMIT+4;
  const title=`${content.shop.name}　／　${content.shop.itemsLabel}　　${blank?'新規登録用':'一括編集用'}`;
  const instructions=[
    '管理IDは変更せず、新規の行は空欄にします。名称は100文字、価格は100文字、説明文は2,000文字まで。'+(headers.length===6?' 追加カテゴリはセル内改行で区切ります。':''),
    '価格は「850円」のように表示する文字を入力。差分更新では空欄の項目は変更せず、上書きでは空欄を消去、一覧にない品目を非表示にします。'
  ];
  let rows=row(1,cell('A1',title,1),36)+instructions.map((s,i)=>row(i+2,cell('A'+(i+2),s,2),30)).join('');
  rows+=row(4,headers.map((h,i)=>cell(letters[i]+4,h,3)).join(''),28);
  for(let i=0;i<ITEM_LIMIT;i++){
    const line=i+5;
    const height=Math.min(180,Math.max(30,18*(data[i]?.[5]?.split("\n").length||1),18*(data[i]?.[3].split('\n').reduce((n,s)=>n+Math.max(1,Math.ceil([...s].length/26)),0)||1)));
    rows+=row(line,headers.map((_,j)=>cell(letters[j]+line,data[i]?.[j]??'',j===0?4:5+i%2)).join(''),data[i]?.[0].length>24?Math.max(height,40):height);
  }
  const contentTypes=[['workbook.xml','sheet'],['styles.xml','styles'],['worksheets/sheet1.xml','worksheet'],['worksheets/sheet2.xml','worksheet']];
  const types=xml(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${contentTypes.map(([name,type])=>`<Override PartName="/xl/${name}" ContentType="${mime}${type}${type==='sheet'?'.main':''}+xml"/>`).join('')}</Types>`);
  const book=xml(`<workbook xmlns="${sheetNS}" xmlns:r="${relNS}"><sheets>
    <sheet name="掲載内容" sheetId="1" r:id="rId1"/><sheet name="設定" sheetId="2" state="hidden" r:id="rId2"/>
    </sheets>${cats.length?`<definedNames><definedName name="CategoryNames">'設定'!$A$2:$A$${cats.length+1}</definedName></definedNames>`:''}</workbook>`);
  const sheet=xml(`<worksheet xmlns="${sheetNS}"><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
    <cols>${[26,32,21,62,22,32].slice(0,headers.length).map((width,i)=>`<col min="${i+1}" max="${i+1}" width="${width}" customWidth="1"/>`).join('')}</cols>
    <sheetData>${rows}</sheetData><autoFilter ref="A4:${last}${end}"/>
    <mergeCells count="3">${[1,2,3].map(n=>`<mergeCell ref="A${n}:${last}${n}"/>`).join('')}</mergeCells>
    ${cats.length?`<dataValidations count="1"><dataValidation type="list" allowBlank="1" showErrorMessage="1" error="登録済みのカテゴリを選んでください。" sqref="E5:E${end}"><formula1>CategoryNames</formula1></dataValidation></dataValidations>`:''}
  </worksheet>`);
  const config=xml(`<worksheet xmlns="${sheetNS}"><sheetData>${[stamp,...cats].map((v,i)=>row(i+1,cell('A'+(i+1),v))).join('')}</sheetData></worksheet>`);
  return zipSync({
    '[Content_Types].xml':types,
    '_rels/.rels':relationships([['officeDocument','xl/workbook.xml']]),
    'xl/workbook.xml':book,'xl/styles.xml':styles(),
    'xl/_rels/workbook.xml.rels':relationships([['worksheet','worksheets/sheet1.xml'],['worksheet','worksheets/sheet2.xml'],['styles','styles.xml']]),
    'xl/worksheets/sheet1.xml':sheet,'xl/worksheets/sheet2.xml':config
  });
}

const invalid='SITE BASEからダウンロードしたExcelファイル（.xlsx）を選んでください。';
const malformed='テンプレートの形式を確認できません。新しいファイルに入力し直してください。';
const tooLarge='ファイルが大きすぎます。画像や不要なシートを除き、2MB以内にしてください。';
const nodes=(root,tag)=>Array.from(root.getElementsByTagNameNS(sheetNS,tag));

function readParts(bytes){
  const wanted=/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet[0-9]+\.xml)$/;
  let total=0,count=0;
  const names=new Set();
  const parts=unzipSync(bytes,{filter:({name,originalSize,size})=>{
    if(++count>150||!Number.isSafeInteger(originalSize)||originalSize<0)throw Error(tooLarge);
    if(!wanted.test(name))return false;
    if(names.has(name))throw Error(malformed);
    names.add(name);
    total+=Math.max(size,originalSize);
    if(total>6*1024*1024)throw Error(tooLarge);
    return true;
  }});
  return path=>{
    if(!Object.hasOwn(parts,path))throw Error(malformed);
    const text=new TextDecoder('utf-8',{fatal:true}).decode(parts[path]);
    if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error(malformed);
    const doc=new DOMParser().parseFromString(text,'application/xml');
    if(doc.querySelector('parsererror'))throw Error(malformed);
    return doc;
  };
}

function inline(element){
  return nodes(element,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('')
    .replace(/_x([0-9a-f]{4})_/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16)))
    .replace(/\r\n?/g,'\n');
}
function readCells(sheet,shared,issues){
  const result=new Map();
  const cells=nodes(sheet,'c');
  if(cells.length>6000)throw Error(tooLarge);
  for(const c of cells){
    const ref=c.getAttribute('r')||'';
    const match=/^([A-Z]+)([1-9][0-9]*)$/.exec(ref);
    if(!match)throw Error(malformed);
    const [,col,index]=match;
    const line=Number(index);
    const type=c.getAttribute('t')||'n';
    let v=nodes(c,'v')[0]?.textContent??'';
    if(nodes(c,'f').length){
      issues.push(`${line}行目（${ref}） 数式は使えません。計算結果を値として貼り付けてください。`);
      continue;
    }
    if(type==='inlineStr')v=inline(c);
    else if(type==='s'){
      if(!/^\d+$/.test(v)||shared[Number(v)]===undefined)throw Error(malformed);
      v=shared[Number(v)];
    }else if(type!=='n'&&type!=='str'&&v!==''){
      issues.push(`${line}行目（${ref}） 文字または数値で入力してください。`);continue;
    }
    if(!v.trim())continue;
    if(!result.has(line))result.set(line,new Map());
    const row=result.get(line);
    if(row.has(col))throw Error(malformed);
    row.set(col,v);
  }
  return result;
}

export async function readWorkbook(file,content,site=location.origin){
  if(!/\.xlsx$/i.test(file.name)||file.size<22)throw Error(invalid);
  if(file.size>2*1024*1024)throw Error(tooLarge);
  let sheet,stamp;
  const errors=[];
  try{
    const part=readParts(new Uint8Array(await file.arrayBuffer()));
    const sheets=nodes(part('xl/workbook.xml'),'sheet');
    if(sheets.length!==2)throw Error(malformed);
    const rels=Array.from(part('xl/_rels/workbook.xml.rels').getElementsByTagNameNS(pkgNS,'Relationship'));
    const strings=rels.some(r=>r.getAttribute('Type')===relNS+'/sharedStrings')
      ?nodes(part('xl/sharedStrings.xml'),'si').map(inline):[];
    function readSheet(name){
      const id=sheets.find(s=>s.getAttribute('name')===name)?.getAttributeNS(relNS,'id');
      const path=rels.find(rel=>rel.getAttribute('Id')===id)?.getAttribute('Target');
      if(!path||!/^(?:\/xl\/)?worksheets\/sheet\d+\.xml$/.test(path))throw Error(malformed);
      return readCells(part(path.startsWith('/')?path.slice(1):'xl/'+path),strings,errors);
    }
    stamp=readSheet('設定').get(1)?.get('A');
    sheet=readSheet('掲載内容');
  }catch(e){throw Error(e.message===tooLarge?tooLarge:malformed);}
  if(stamp!==await listStamp(content,site))throw Error('出力元のサイト・業種または掲載一覧が異なります。最新のテンプレートをダウンロードし直してください。');
  const headers=columns(content),heading=sheet.get(4);
  if(heading?.size!==headers.length||headers.some((label,i)=>heading.get(letters[i])!==label))
    throw Error('4行目の見出しや列の順番を変更せずにお使いください。');
  const rows=[];
  for(const [line,row] of sheet){
    if(line<5)continue;
    if([...row.keys()].some(col=>col.length!==1||!letters.slice(0,headers.length).includes(col)))
      errors.push(`${line}行目　入力欄以外にデータがあります。`);
    rows.push({line,values:headers.map((_,i)=>row.get(letters[i])??'')});
  }
  if(rows.length>ITEM_LIMIT)errors.push(`入力する品目は${ITEM_LIMIT}件以内にしてください。`);
  return {rows,errors};
}

export async function downloadWorkbook(content,blank){
  const bytes=await createWorkbook(content,blank);
  const blob=new Blob([bytes],{type:mime+'sheet'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.download=`SITE-BASE_${content.shop.itemsLabel.replace(/[\\/:*?"<>|]/g,'_')}_${blank?'新規登録':'一括編集'}.xlsx`;
  a.href=url;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
