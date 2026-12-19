// © 2026 SIKUMI LAB — Convert between editable rows and a single staged item list.
import {categoriesOf,featuresOf} from './model.js?v=20261219-1';

export const ITEM_LIMIT=100;

export function columns(content){
  return ['管理ID','名称','価格','説明文',...(featuresOf(content).categories?['カテゴリ','追加カテゴリ']:[])];
}
export function categoryNames(content){
  return featuresOf(content).categories ? categoriesOf(content).map(c=>c.name) : [];
}
export function itemRows(content){
  const grouped=featuresOf(content).categories;
  const names=new Map(categoriesOf(content).map(c=>[c.id,c.name]));
  return content.items.map(i=>[i.id,i.name,i.price||'',i.body||'',...(grouped?[names.get(i.categoryId)||'',(i.extraCategoryIds||[]).map(id=>names.get(id)).join('\n')]:[])]);
}

// Restrict a workbook to this site/profile and the list it was exported from.
// No photos, videos, authentication data or inquiry records go into the file.
export async function listStamp(content,site){
  const list=[site,content.profile,columns(content),categoryNames(content),itemRows(content),
    content.items.map(i=>[!!i.hidden,!!i.published])];
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(list)));
  return 'SITE-BASE-1-'+Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}

const normalize=s=>s.normalize('NFKC').toLocaleLowerCase('ja');
const fields=[['name','名称',100],['price','価格',100],['body','説明文',2000]];
const emptyItem=()=>({
  id:crypto.randomUUID(),published:true,hidden:false,startAt:null,endAt:null,image:'',
  newEnabled:false,newMode:'auto',badges:[],customBadge:'',customBadgeEnabled:false
});

// Never change source entries. In particular, the workbook has no authority
// over existing visibility, publication times, badges, media or sort order.
export function planImport(content,rows,mode){
  if(!['merge','replace'].includes(mode))throw Error('読み込み方法を選んでください。');
  const replace=mode==='replace',grouped=featuresOf(content).categories;
  const cats=categoriesOf(content);
  const byName=new Map(cats.map(c=>[normalize(c.name),c]));
  const positions=new Map(content.items.map((item,index)=>[item.id,index]));
  const items=content.items.slice(),seen=new Set(),changes=[],errors=[];
  let add=0,update=0,hide=0,unchanged=0;
  for(const {line,values} of rows){
    const [id,name,price,body,category='',additional='']=values.map(s=>s.trim());
    const error=message=>errors.push(`${line}行目　${message}`);
    if(id&&!positions.has(id)){error('管理IDが一覧にありません。新規登録は管理IDを空欄にしてください。');continue;}
    if(id&&seen.has(id)){error('管理IDが重複しています。');continue;}
    if(id)seen.add(id);
    const old=id?items[positions.get(id)]:undefined;
    if(!name&&(!old||replace)){error('名称を入力してください。');continue;}
    const item=old?{...old}:emptyItem();
    const edits=[];
    fields.forEach(([key,label,max],index)=>{
      const value=[name,price,body][index];
      if(old&&!replace&&!value)return;
      if([...value].length>max)error(`${label}は${max}文字以内です。`);
      if(key!=='body'&&/[\n\r]/.test(value))error(`${label}には改行を入れられません。`);
      if(value!==(old?.[key]||''))edits.push([label,old?.[key]||'',value]);
      item[key]=value;
    });
    if(grouped&&(category||replace)){
      const target=byName.get(normalize(category));
      if(category&&!target){error(`「${category.slice(0,60)}」は未登録です。カテゴリ管理で登録してから再出力してください。`);continue;}
      if((old?.categoryId||'')!==(target?.id||'')){
        edits.push(['カテゴリ',cats.find(c=>c.id===old?.categoryId)?.name||'',target?.name||'']);
        item.categoryId=target?.id||'';
      }
    }
    if(grouped){
      const previous=old?.extraCategoryIds||[];
      const extras=additional?additional.split(/\r?\n/).map(n=>byName.get(normalize(n.trim()))?.id)
        :replace?[]:previous.filter(id=>id!==item.categoryId);
      if(extras.some(v=>!v||!item.categoryId||v===item.categoryId)||new Set(extras).size!==extras.length){
        error('追加カテゴリは登録済みの名前をセル内改行で区切り、主カテゴリと重複しないようにしてください。');continue;
      }
      if(JSON.stringify(extras)!==JSON.stringify(previous)){
        const labels=ids=>ids.map(id=>cats.find(c=>c.id===id)?.name).join('、');
        edits.push(['追加カテゴリ',labels(previous),labels(extras)]);
        if(extras.length)item.extraCategoryIds=extras;else delete item.extraCategoryIds;
      }
    }
    if(!old){
      items.push(item);add++;
    }else if(edits.length){
      items[positions.get(id)]=item;update++;
    }else{unchanged++;continue;}
    changes.push({item,kind:old?'変更':'追加',edits,line});
  }
  if(!rows.length)errors.push('品目がありません。空のファイルは取り込めません。');
  if(items.length>ITEM_LIMIT)errors.push(`取り込み後は${items.length}件です。非表示を含めて${ITEM_LIMIT}件以内にしてください。`);
  if(errors.length)return {errors};
  if(replace){
    for(const [index,old] of content.items.entries()){
      if(!old.hidden&&!seen.has(old.id)){
        const item={...old,hidden:true};
        items[index]=item;
        changes.push({item,kind:'非表示',edits:[]});hide++;
      }
    }
  }
  return {items,changes,add,update,hide,unchanged};
}
