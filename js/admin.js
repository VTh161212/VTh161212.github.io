import { supabase } from './supabase-client.js';
import { sbsTransferDescription } from './payment-utils.js';

const loginSection=document.getElementById('adminLogin');
const dashboard=document.getElementById('adminDashboard');
const loginForm=document.getElementById('adminLoginForm');
const loginMessage=document.getElementById('adminLoginMessage');
const message=document.getElementById('adminMessage');
const productForm=document.getElementById('productForm');
const productRows=document.getElementById('adminProducts');
const blogForm=document.getElementById('blogForm');
const blogRows=document.getElementById('adminBlogs');
const orderRows=document.getElementById('adminOrders');
const statusOptions=['pending','processing','shipped','delivered','cancelled'];
let products=[];
let blogs=[];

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
  await Promise.all([loadProducts(),loadBlogs(),loadOrders()]);
}
async function loadProducts(){
  const {data,error}=await supabase.from('products').select('id,name,category,price,stock,image_url,description').order('created_at',{ascending:false});
  if(error){setMessage(error.message,true);return;}
  products=data||[];
  productRows.innerHTML=products.map(product=>'<tr><td>'+escapeHtml(product.name)+'</td><td>'+escapeHtml(product.category||'')+'</td><td>'+money(product.price)+'</td><td>'+Number(product.stock||0)+'</td><td><button type="button" data-edit-product="'+escapeHtml(product.id)+'">Sửa</button><button type="button" data-delete-product="'+escapeHtml(product.id)+'">Xóa</button></td></tr>').join('');
}
async function loadOrders(){
  const {data,error}=await supabase.from('orders').select('id,customer_name,customer_phone,total_amount,shipping_fee,payment_method,status,created_at').order('created_at',{ascending:false});
  if(error){setMessage(error.message,true);return;}
  orderRows.innerHTML=(data||[]).map(order=>'<tr><td>'+escapeHtml(order.id)+'</td><td>'+escapeHtml(order.customer_name)+'</td><td>'+escapeHtml(order.customer_phone)+'</td><td>'+money(order.shipping_fee)+'</td><td>'+money(order.total_amount)+'</td><td>'+escapeHtml(order.payment_method==='transfer'?'Chuyển khoản VietQR':'COD')+'</td><td>'+(order.payment_method==='transfer'?'<strong>'+escapeHtml(sbsTransferDescription(order.id))+'</strong>':'—')+'</td><td>'+escapeHtml(order.status||'pending')+'</td><td><select data-order-status="'+escapeHtml(order.id)+'">'+statusOptions.map(status=>'<option value="'+status+'"'+(status===order.status?' selected':'')+'>'+status+'</option>').join('')+'</select><button type="button" data-update-order="'+escapeHtml(order.id)+'">Lưu</button></td></tr>').join('');
}
async function loadBlogs(){
  const {data,error}=await supabase.from('blog_posts').select('id,title,summary,content,cover_image,category,created_at').order('created_at',{ascending:false});
  if(error){setMessage('Không tải được bài viết. Kiểm tra bảng blog_posts và chạy blog-categories.sql nếu thiếu cột category. '+error.message,true);return;}
  blogs=data||[];
  blogRows.innerHTML=blogs.map(blog=>'<tr><td>'+escapeHtml(blog.title)+'</td><td>'+escapeHtml(blog.category||'Kiến thức')+'</td><td>'+escapeHtml(blog.created_at?new Date(blog.created_at).toLocaleDateString('vi-VN'):'')+'</td><td><button type="button" data-edit-blog="'+escapeHtml(blog.id)+'">Sửa</button><button type="button" data-delete-blog="'+escapeHtml(blog.id)+'">Xóa</button></td></tr>').join('');
}
function resetProductForm(){productForm.reset();productForm.elements.id.value='';productForm.elements.stock.value='0';document.getElementById('productFormTitle').textContent='Thêm sản phẩm';document.getElementById('productCancelEdit').hidden=true;}
function resetBlogForm(){blogForm.reset();blogForm.elements.id.value='';blogForm.elements.category.value='Kiến thức';document.getElementById('blogFormTitle').textContent='Thêm bài viết';document.getElementById('blogCancelEdit').hidden=true;}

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
blogForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const values=Object.fromEntries(new FormData(blogForm));
  const id=String(values.id||'').trim();delete values.id;
  values.title=String(values.title||'').trim();values.summary=String(values.summary||'').trim();
  values.content=String(values.content||'').trim();values.cover_image=String(values.cover_image||'').trim()||null;
  if(!['Xu hướng','Tin tức','Kiến thức','Chính sách'].includes(values.category)){setMessage('Vui lòng chọn danh mục hợp lệ.',true);return;}
  const submit=blogForm.querySelector('[type="submit"]');submit.disabled=true;
  try{
    const result=id?await supabase.from('blog_posts').update(values).eq('id',id):await supabase.from('blog_posts').insert(values);
    if(result.error)throw result.error;
    setMessage(id?'Đã cập nhật bài viết.':'Đã thêm bài viết.');
    resetBlogForm();await loadBlogs();
  }catch(error){setMessage(error.message||'Không thể lưu bài viết.',true);}
  finally{submit.disabled=false;}
});
blogRows.addEventListener('click',async event=>{
  const edit=event.target.closest('[data-edit-blog]');
  if(edit){
    const blog=blogs.find(item=>String(item.id)===String(edit.dataset.editBlog));
    if(!blog){setMessage('Không tìm thấy bài viết cần sửa.',true);return;}
    for(const field of ['id','title','summary','content','cover_image','category']){
      const input=blogForm.elements.namedItem(field);
      if(input)input.value=blog[field]??(field==='category'?'Kiến thức':'');
    }
    document.getElementById('blogFormTitle').textContent='Cập nhật bài viết';
    document.getElementById('blogCancelEdit').hidden=false;
    blogForm.scrollIntoView({behavior:'smooth',block:'start'});
    return;
  }
  const remove=event.target.closest('[data-delete-blog]');
  if(remove&&confirm('Xóa bài viết này?')){
    const {error}=await supabase.from('blog_posts').delete().eq('id',remove.dataset.deleteBlog);
    if(error)setMessage(error.message,true);else{setMessage('Đã xóa bài viết.');await loadBlogs();}
  }
});
document.getElementById('blogCancelEdit').addEventListener('click',resetBlogForm);
orderRows.addEventListener('click',async event=>{
  const button=event.target.closest('[data-update-order]');if(!button)return;
  const select=orderRows.querySelector('[data-order-status="'+CSS.escape(button.dataset.updateOrder)+'"]');
  const {error}=await supabase.from('orders').update({status:select.value}).eq('id',button.dataset.updateOrder);
  if(error)setMessage(error.message,true);else{setMessage('Đã cập nhật trạng thái đơn hàng.');await loadOrders();}
});
document.getElementById('refreshOrders').addEventListener('click',loadOrders);

verifyAdmin();
