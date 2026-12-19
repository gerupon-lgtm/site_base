// © 2026 SIKUMI LAB
import {planImport,ITEM_LIMIT} from './bulk-items.js?v=20261219-1';
import {downloadWorkbook,readWorkbook} from './workbook.js?v=20261219-1';

export function openBulkItems({dialog,openDialog,closeDialog,esc,content,current,stage}){
  const source=content;
  openDialog(`<div class="dialog-top"><h2 id="dialog-title">Excelで一括編集</h2><button data-close>閉じる</button></div>
    <form id="bulk-form">
      <section class="bulk-section">
        <h3>1　テンプレートをダウンロード</h3>
        <p>${esc(content.shop.itemsLabel)}の全${content.items.length}件が対象です。カテゴリを絞り込んでいても、作業中・非表示を含むすべての品目を書き出します。</p>
        <div class="actions">
          <button type="button" id="bulk-current">現在の一覧（.xlsx）</button>
          <button type="button" id="bulk-blank">新規登録用（空の表）</button>
        </div>
        <p class="small muted">既存の管理IDは変更せず、新しい品目は管理IDを空欄にして末尾に追加します。価格は「850円」「時価」など表示したい文字で入力してください。</p>
      </section>
      <section class="bulk-section">
        <h3>2　読み込み方法を選択</h3>
        <label class="bulk-choice"><input type="radio" name="mode" value="merge" checked><span><strong>差分更新</strong>　価格変更・追加に
          <small>入力した項目だけ更新します。空欄の項目と表にない品目はそのままです。</small></span></label>
        <label class="bulk-choice"><input type="radio" name="mode" value="replace"><span><strong>上書き</strong>　一覧の入れ替えに
          <small>空欄にした価格・説明文・カテゴリは消去し、表にない品目は非表示にします。写真は残り、後で再表示できます。</small></span></label>
      </section>
      <section class="bulk-section">
        <h3><label for="bulk-file">3　編集したファイルを選択</label></h3>
        <input id="bulk-file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet">
        <p class="small muted">非表示を含めて最大${ITEM_LIMIT}件。写真・動画・バッジ・公開設定は引き継ぎます。既存の表示順は変わりません。</p>
        <div id="bulk-preview" role="status" aria-live="polite" tabindex="-1"></div>
      </section>
      <div class="actions sticky-actions"><button type="button" data-close>キャンセル</button>
        <button class="primary" id="bulk-stage" type="submit" disabled>作業一覧へ追加</button></div>
    </form>`);
  const form=dialog.querySelector('#bulk-form');
  const file=form.querySelector('#bulk-file'),preview=form.querySelector('#bulk-preview'),submit=form.querySelector('#bulk-stage');
  let parsed=null,plan=null,sequence=0;
  const show=html=>{
    preview.innerHTML=html;
    if(html){
      const area=preview.closest('.dialog-scroll');
      area.scrollTop+=preview.getBoundingClientRect().top-area.getBoundingClientRect().top-16;
    }
  };
  const report=errors=>{
    submit.disabled=true;plan=null;
    show(`<div class="bulk-errors"><strong>取り込めませんでした</strong><ul>${errors.map(error=>`<li>${esc(error)}</li>`).join('')}</ul></div>`);
  };
  for(const btn of form.querySelectorAll('#bulk-current,#bulk-blank')){
    btn.onclick=async()=>{
      btn.disabled=true;
      try{await downloadWorkbook(source,btn.id==='bulk-blank');}
      catch{report(['ダウンロードできませんでした。もう一度お試しください。']);}
      finally{btn.disabled=false;}
    };
  }
  function draw(){
    if(!parsed)return;
    if(parsed.errors.length)return report(parsed.errors);
    const result=planImport(source,parsed.rows,form.elements.mode.value);
    if(result.errors)return report(result.errors);
    plan=result;
    submit.disabled=!plan.changes.length;
    const summary=`追加 ${plan.add}件　変更 ${plan.update}件　非表示 ${plan.hide}件`;
    show(`<div class="bulk-result">
      <strong>${plan.changes.length?summary:'変更はありません'}</strong>
      <p class="small">${plan.changes.length?'「作業一覧へ追加」後、内容を確認してからまとめて確定してください。':'入力した内容は現在の一覧と同じです。'}</p>
      ${plan.hide?`<label class="bulk-warning"><input type="checkbox" id="bulk-ack"> 表にない${plan.hide}件を非表示にします</label>`:''}
      </div>
      ${plan.changes.map(({item,kind,line,edits})=>`<div class="bulk-change">
        <div><strong>${kind}　${esc(item.name)}</strong>${line?`<span class="small muted"> ${line}行目</span>`:''}</div>
        ${edits.map(([label,old,value])=>`<div class="small">${label}　${kind==='変更'?`${esc(old||'空欄')} → `:''}${esc(value||'空欄')}</div>`).join('')}
      </div>`).join('')}`);
    const ack=preview.querySelector('#bulk-ack');
    if(ack){submit.disabled=true;ack.onchange=()=>{submit.disabled=!ack.checked;};}
  }
  form.elements.mode.forEach(input=>input.onchange=draw);
  file.onchange=async()=>{
    const id=++sequence;
    parsed=plan=null;submit.disabled=true;
    if(!file.files.length){show('');return;}
    preview.textContent='読み込み中…';
    try{
      const result=await readWorkbook(file.files[0],source);
      if(id!==sequence||!form.isConnected)return;
      parsed=result;draw();
    }catch(error){if(id===sequence&&form.isConnected)report([error.message]);}
  };
  form.onsubmit=e=>{
    e.preventDefault();
    if(!plan||submit.disabled)return;
    if(current()!==source)return report(['一覧が更新されました。画面を閉じてからもう一度お試しください。']);
    if(stage(plan))closeDialog();
    else report(['保存容量が不足しているか、このブラウザで保存できません。作業一覧は変更していません。']);
  };
}
