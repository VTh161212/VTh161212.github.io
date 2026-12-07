import { supabase } from './supabase-client.js';

const loginSection=document.getElementById('adminLogin');
const dashboard=document.getElementById('adminDashboard');
const loginForm=document.getElementById('adminLoginForm');
const loginMessage=document.getElementById('adminLoginMessage');
const message=document.getElementById('adminMessage');
const productForm=document.getElementById('productForm');
const productRows=document.getElementById('adminProducts');
const orderRows=document.getElementById('adminOrders');
const statusOptions=['pending','processing','shipped','delivered','cancelled'];
let products=[];

function escapeHtml(value=''){
  return String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function money(value){return new Intl.NumberFormat('vi-VN').format(value||0)+'₫';}
function setMessage(text,isError=false){message.textContent=text;message.classList.toggle('is-error',isError);}

async function verifyAdmin(){
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){loginSection.hidden=false;dashboard.hidden=true;return;}
  const {data:profile,error}=await supabase.from('profiles').select('role').eq('id',session.user.id).maybeSingle();
  if(error||profile?.role!=='admin'){
    await supabase.auth.signOut();loginSection.hidden=false;dashboard.hidden=true;
    loginMessage.textContent=error?.message||'Tài khoản này chưa được cấp quyền admin trong profiles.role.';
    return;
  }
  loginSection.hidden=true;dashboard.hidden=false;
  await Promise.all([loadProducts(),loadOrders()]);
}
async function loadProducts(){
  const {data,error}=await supabase.from('products').select('id,name,category,price,stock,image_url,description').order('created_at',{ascending:false});
  if(error){setMessage(error.message,true);return;}
  products=data||[];
  productRows.innerHTML=products.map(product=>'<tr><td>'+escapeHtml(product.name)+'</td><td>'+escapeHtml(product.category||'')+'</td><td>'+money(product.price)+'</td><td>'+Number(product.stock||0)+'</td><td><button type="button" data-edit-product="'+escapeHtml(product.id)+'">Sửa</button><button type="button" data-delete-product="'+escapeHtml(product.id)+'">Xóa</button></td></tr>').join('');
}
async function loadOrders(){
  const {data,error}=await supabase.from('orders').select('id,customer_name,customer_phone,total_amount,status,created_at').order('created_at',{ascending:false});
  if(error){setMessage(error.message,true);return;}
  orderRows.innerHTML=(data||[]).map(order=>'<tr><td>'+escapeHtml(order.id)+'</td><td>'+escapeHtml(order.customer_name)+'</td><td>'+escapeHtml(order.customer_phone)+'</td><td>'+money(order.total_amount)+'</td><td>'+escapeHtml(order.status||'pending')+'</td><td><select data-order-status="'+escapeHtml(order.id)+'">'+statusOptions.map(status=>'<option value="'+status+'"'+(status===order.status?' selected':'')+'>'+status+'</option>').join('')+'</select><button type="button" data-update-order="'+escapeHtml(order.id)+'">Lưu</button></td></tr>').join('');
}
function resetProductForm(){productForm.reset();productForm.elements.id.value='';productForm.elements.stock.value='0';document.getElementById('productFormTitle').textContent='Thêm sản phẩm';document.getElementById('productCancelEdit').hidden=true;}

loginForm.addEventListener('submit',async event=>{
  event.preventDefault();loginMessage.textContent='Đang đăng nhập...';
  const values=Object.fromEntries(new FormData(loginForm));
  const {error}=await supabase.auth.signInWithPassword({email:values.email,password:values.password});
  if(error){loginMessage.textContent=error.message;return;}
  await verifyAdmin();
});
document.getElementById('adminSignOut').addEventListener('click',async()=>{await supabase.auth.signOut();await verifyAdmin();});
productForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const values=Object.fromEntries(new FormData(productForm));
  const id=String(values.id||'').trim();delete values.id;
  values.price=Number(values.price);values.stock=Number(values.stock);
  values.image_url=values.image_url||null;values.description=values.description||null;
  const result=id?await supabase.from('products').update(values).eq('id',id):await supabase.from('products').insert(values);
  if(result.error){setMessage(result.error.message,true);return;}
  setMessage(id?'Đã cập nhật sản phẩm.':'Đã thêm sản phẩm.');resetProductForm();await loadProducts();
});
productRows.addEventListener('click',async event=>{
  const edit=event.target.closest('[data-edit-product]');
  if(edit){
    const product=products.find(item=>String(item.id)===String(edit.dataset.editProduct));
    if(!product){setMessage('Không tìm thấy sản phẩm cần sửa.',true);return;}
    for(const field of ['id','name','category','price','stock','image_url','description']){
      const input=productForm.elements.namedItem(field);
      if(input)input.value=product[field]??'';
    }
    document.getElementById('productFormTitle').textContent='Cập nhật sản phẩm';
    document.getElementById('productCancelEdit').hidden=false;
    productForm.scrollIntoView({behavior:'smooth',block:'start'});
    return;
  }
  const remove=event.target.closest('[data-delete-product]');
  if(remove&&confirm('Xóa sản phẩm này?')){const {error}=await supabase.from('products').delete().eq('id',remove.dataset.deleteProduct);if(error)setMessage(error.message,true);else{setMessage('Đã xóa sản phẩm.');await loadProducts();}}
});
document.getElementById('productCancelEdit').addEventListener('click',resetProductForm);
orderRows.addEventListener('click',async event=>{
  const button=event.target.closest('[data-update-order]');if(!button)return;
  const select=orderRows.querySelector('[data-order-status="'+CSS.escape(button.dataset.updateOrder)+'"]');
  const {error}=await supabase.from('orders').update({status:select.value}).eq('id',button.dataset.updateOrder);
  if(error)setMessage(error.message,true);else{setMessage('Đã cập nhật trạng thái đơn hàng.');await loadOrders();}
});
document.getElementById('refreshOrders').addEventListener('click',loadOrders);

verifyAdmin();
