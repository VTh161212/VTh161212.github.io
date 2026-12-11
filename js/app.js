import { supabase } from './supabase-client.js';
import { sbsTransferDescription } from './payment-utils.js';

const $ = (s, root=document) => root.querySelector(s);
const nav = $('#mainNav');
const menuToggle = $('.menu-toggle');
const main = $('main');
const sbsCartToast=document.createElement('div');
sbsCartToast.className='sbs-cart-toast';
sbsCartToast.setAttribute('role','status');
sbsCartToast.setAttribute('aria-live','polite');
sbsCartToast.setAttribute('aria-atomic','true');
document.body.appendChild(sbsCartToast);
let sbsCartToastTimer=null;

// Tách nội dung thành các trang độc lập: chỉ trang đang chọn được hiển thị.
const pageDefinitions = {
  home: ['home-video', 'home', 'brand-marquee', 'trust-pillars', 'need-finder', 'featured-home', 'routine-guide'],
  products: ['products'],
  collections: ['collections'],
  brands: ['brands'],
  blog: ['blog'],
  about: ['about'],
  contact: ['contact']
};
const pageViews = {};
Object.entries(pageDefinitions).forEach(([pageName, sectionIds]) => {
  const view = document.createElement('div');
  view.className = 'page-view';
  view.dataset.page = pageName;
  view.setAttribute('aria-label', pageName);
  sectionIds.forEach(sectionId => {
    const section = document.getElementById(sectionId);
    if (section) view.appendChild(section);
  });
  main.appendChild(view);
  pageViews[pageName] = view;
});

const navLinks = [...nav.querySelectorAll('.nav-link')];
const navRouteLinks = [...nav.querySelectorAll('a[href^="#"]')];
const megaMenuToggles = [...nav.querySelectorAll('.mega-menu-toggle')];
let lastNavInputWasPointer = false;
nav.addEventListener('pointerdown', event => {
  lastNavInputWasPointer = event.pointerType === 'mouse';
});
function closeMegaMenus() {
  megaMenuToggles.forEach(toggle => {
    toggle.setAttribute('aria-expanded', 'false');
    toggle.closest('.nav-item')?.classList.remove('is-mega-open');
  });
}
function setActiveNav(pageName) {
  navLinks.forEach(link => {
    const active = link.getAttribute('href') === `#${pageName}`;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}
function sbsScrollToTop() {
  window.scrollTo({
    top: 0,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  });
}
function showPage(pageName, updateAddress = true) {
  if (!pageViews[pageName]) pageName = 'home';
  Object.entries(pageViews).forEach(([name, view]) => {
    const active = name === pageName;
    view.classList.toggle('is-active', active);
    view.setAttribute('aria-hidden', String(!active));
  });
  setActiveNav(pageName);
  nav.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
  closeMegaMenus();
  if (updateAddress && location.hash !== `#${pageName}`) {
    history.pushState({page: pageName}, '', `#${pageName}`);
  }
  sbsScrollToTop();
  document.dispatchEvent(new Event('sbs:page-shown'));
}
menuToggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
  if (!open) closeMegaMenus();
});
megaMenuToggles.forEach(toggle => toggle.addEventListener('click', () => {
  const item = toggle.closest('.nav-item');
  const open = toggle.getAttribute('aria-expanded') !== 'true';
  closeMegaMenus();
  toggle.setAttribute('aria-expanded', String(open));
  item?.classList.toggle('is-mega-open', open);
}));
nav.querySelectorAll('.nav-item--has-mega').forEach(item => item.addEventListener('pointerleave', event => {
  if (event.pointerType !== 'mouse' || window.innerWidth <= 980) return;
  const toggle = item.querySelector('.mega-menu-toggle');
  if (toggle?.getAttribute('aria-expanded') === 'true') {
    toggle.setAttribute('aria-expanded', 'false');
    item.classList.remove('is-mega-open');
  }
  if (lastNavInputWasPointer && item.contains(document.activeElement)) document.activeElement.blur();
}));
navRouteLinks.forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  const target = link.getAttribute('href').slice(1);
  if (target === 'about') {
    showPage('about');
    openModal('brandStory');
    return;
  }
  showPage(pageViews[target] ? target : 'home');
}));

// Các liên kết nội bộ cũng mở đúng trang riêng, không cuộn đến section.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || nav.contains(link)) return;
  const targetPage = link.getAttribute('href').slice(1);
  if (targetPage === 'about') {
    event.preventDefault();
    showPage('about');
    openModal('brandStory');
    return;
  }
  if (pageViews[targetPage]) {
    event.preventDefault();
    showPage(targetPage);
  }
});
window.addEventListener('popstate', () => showPage(location.hash.slice(1) || 'home', false));
const initialPage = location.hash.slice(1);
showPage(pageViews[initialPage] ? initialPage : 'home', false);

const announcementMessages=[
  'ĐĂNG KÝ TÀI KHOẢN MỚI — GIẢM 30% TỐI ĐA 50.000₫ CHO ĐƠN TỪ 200.000₫ VỚI MÃ CHAO30',
  'SKIN BY SARA — ADVANCED SKINCARE',
  'MIỄN PHÍ VẬN CHUYỂN CHO ĐƠN HÀNG TỪ 500.000Đ',
  'TƯ VẤN CHĂM SÓC DA CÁ NHÂN HÓA 1:1'
];
const announcementMessage=document.querySelector('[data-announcement-message]');
if(announcementMessage){
  let announcementIndex=0;
  setInterval(()=>{
    const announcement=announcementMessage.closest('.announcement');
    announcement?.classList.add('is-changing');
    setTimeout(()=>{
      announcementIndex=(announcementIndex+1)%announcementMessages.length;
      announcementMessage.textContent=announcementMessages[announcementIndex];
      announcement?.classList.remove('is-changing');
    },280);
  },4500);
}

// Keyboard and outside-click behavior for responsive navigation.
document.addEventListener('keydown', event => {
  if (event.key === 'Tab' || event.key.startsWith('Arrow')) lastNavInputWasPointer = false;
  if (event.key !== 'Escape') return;
  const openMegaToggle = megaMenuToggles.find(toggle => toggle.getAttribute('aria-expanded') === 'true');
  if (openMegaToggle) {
    closeMegaMenus();
    openMegaToggle.focus();
    return;
  }
  if (nav.classList.contains('open')) {
    nav.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.focus();
  }
});
document.addEventListener('click', event => {
  if (!event.target.closest('.nav-item--has-mega')) {
    closeMegaMenus();
    const focusedMegaItem = nav.querySelector('.nav-item--has-mega:focus-within');
    if (focusedMegaItem?.contains(document.activeElement)) document.activeElement.blur();
  }
  if (window.innerWidth <= 980 && nav.classList.contains('open') &&
      !nav.contains(event.target) && !menuToggle.contains(event.target)) {
    nav.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
    closeMegaMenus();
  }
});



const modalBackdrop = $('#modalBackdrop');
const modalTitle = $('#modalTitle');
const modalContent = $('#modalContent');
let authUser = null;
let currentProfile = null;

function escapeHtml(value='') {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function sbsWelcomeOfferMarkup(expiresAt, includeConfirmation=false) {
  const expiry=expiresAt&&Number.isFinite(new Date(expiresAt).getTime())
    ?new Date(expiresAt).toLocaleString('vi-VN')
    :'14 ngày kể từ thời điểm tạo tài khoản';
  return '<section class="welcome-offer-card"><p class="eyebrow">ƯU ĐÃI CHÀO MỪNG KHÁCH HÀNG MỚI</p><strong class="welcome-offer-code">CHAO30</strong><p>Giảm 30% tiền hàng, tối đa 50.000₫ cho đơn từ 200.000₫.</p><p>Áp dụng cho đơn hàng đầu tiên, 1 lần/tài khoản; không áp dụng trên phí vận chuyển.</p><p class="welcome-offer-expiry">Hạn sử dụng: <strong>'+escapeHtml(expiry)+'</strong></p>'+(includeConfirmation?'<p>Vui lòng xác nhận email để đăng nhập và sử dụng mã.</p>':'')+'</section>';
}
function safeImageUrl(value) {
  const url=String(value||'');
  return /^https:\/\//i.test(url)||/^data:image\/(?:webp|png|jpe?g|gif);base64,/i.test(url)?url:'';
}
function renderAccountMenu() {
  modalTitle.textContent=authUser?'Tài khoản của bạn':'Tài khoản khách hàng';
  if(!authUser){
    modalContent.innerHTML='<div class="account-menu-preview"><button type="button" data-view="login">Đăng nhập</button><button type="button" data-view="register">Đăng ký</button></div>';
    return;
  }
  const name=currentProfile?.full_name||authUser.email||'Khách hàng';
  modalContent.innerHTML='<p>'+escapeHtml(name)+'</p><div class="account-menu-preview"><button type="button" data-view="orders">Lịch sử đặt hàng</button><button type="button" data-sign-out>Đăng xuất</button></div>';
}
async function loadProfile(user) {
  if(!user){currentProfile=null;return;}
  const {data,error}=await supabase.from('profiles').select('id,full_name,phone,address,role').eq('id',user.id).maybeSingle();
  if(error){console.error('Không đọc được profiles:',error.message);currentProfile=null;return;}
  if(data){currentProfile=data;return;}
  const metadata=user.user_metadata||{};
  const {data:created,error:createError}=await supabase.from('profiles').upsert({id:user.id,full_name:metadata.full_name||null,phone:metadata.phone||null},{onConflict:'id'}).select('id,full_name,phone,address,role').single();
  if(createError)console.error('Không tạo được profile:',createError.message);
  currentProfile=created||null;
}
async function loadOrderHistory() {
  if(!authUser){modalContent.innerHTML='<div class="modal-empty"><p>Đăng nhập để xem lịch sử đơn hàng.</p><button class="btn btn-dark" type="button" data-view="login">Đăng nhập</button></div>';return;}
  modalContent.innerHTML='<p class="muted">Đang tải đơn hàng...</p>';
  const {data:orders,error}=await supabase.from('orders').select('id,customer_name,subtotal,discount_code,discount_amount,total_amount,shipping_fee,payment_method,status,created_at').eq('user_id',authUser.id).order('created_at',{ascending:false});
  if(error){modalContent.innerHTML='<p class="muted">Không tải được lịch sử đơn hàng: '+escapeHtml(error.message)+'</p>';return;}
  if(!orders?.length){modalContent.innerHTML='<div class="modal-empty"><span>▤</span><p>Bạn chưa có đơn hàng.</p></div>';return;}
  const {data:items}=await supabase.from('order_items').select('order_id,product_name,quantity,price').in('order_id',orders.map(order=>order.id));
  const itemsByOrder=new Map();
  (items||[]).forEach(item=>itemsByOrder.set(item.order_id,[...(itemsByOrder.get(item.order_id)||[]),item]));
  modalContent.innerHTML='<div class="order-history">'+orders.map(order=>'<article class="order-history-item"><h3>Đơn '+escapeHtml(order.id)+'</h3><p>'+new Date(order.created_at).toLocaleString('vi-VN')+' · '+escapeHtml(order.status||'pending')+'</p><ul>'+(itemsByOrder.get(order.id)||[]).map(item=>'<li>'+escapeHtml(item.product_name)+' × '+item.quantity+' · '+sbsMoney(item.price)+'</li>').join('')+'</ul><p>Tạm tính tiền hàng: '+sbsMoney(order.subtotal||Math.max(0,Number(order.total_amount)-Number(order.shipping_fee)))+'</p><p>Giảm giá ưu đãi'+(order.discount_code?' ('+escapeHtml(order.discount_code)+')':'')+': −'+sbsMoney(order.discount_amount)+'</p><p>Phí vận chuyển: '+sbsMoney(order.shipping_fee)+'</p><p>Thanh toán: '+(order.payment_method==='transfer'?'Chuyển khoản':'Khi nhận hàng')+'</p><strong>'+sbsMoney(order.total_amount)+'</strong></article>').join('')+'</div>';
}
async function initializeSupabase() {
  const [sessionResult,blogResult]=await Promise.all([
    supabase.auth.getSession(),
    supabase.from('blog_posts').select('id,title,summary,content,cover_image,category,created_at').order('created_at',{ascending:false})
  ]);
  authUser=sessionResult.data.session?.user||null;
  await loadProfile(authUser);
  supabase.auth.onAuthStateChange((event,session)=>{
    authUser=session?.user||null;
    loadProfile(authUser).then(()=>{if(!modalBackdrop.hidden&&modalTitle.textContent.includes('Tài khoản'))renderAccountMenu();});
    if(event==='PASSWORD_RECOVERY')openModal('resetPassword');
  });
  let posts=blogResult.data;
  let postError=blogResult.error;
  if(postError?.message?.includes('column blog_posts.category does not exist')){
    console.warn('Bảng blog_posts chưa có cột category; đang dùng danh mục dự phòng. Chạy blog-categories.sql để lưu danh mục.');
    const legacyBlogResult=await supabase.from('blog_posts').select('id,title,summary,content,cover_image,created_at').order('created_at',{ascending:false});
    posts=legacyBlogResult.data;
    postError=legacyBlogResult.error;
  }
  if(postError)console.error('Không tải được blog_posts:',postError.message);
  SBS_BLOG_POSTS=(posts||[]).map(row=>({
    id:escapeHtml(row.id),category:normalizeBlogCategory(row.category,row.title),date:row.created_at?new Date(row.created_at).toLocaleDateString('vi-VN'):'',
    read:'',art:'SKIN BY SARA',title:escapeHtml(row.title),excerpt:escapeHtml(row.summary||''),lead:escapeHtml(row.summary||''),
    sections:[['Nội dung',escapeHtml(row.content||'')]],note:'',cover_image:safeImageUrl(row.cover_image)
  }));
  renderBlog();
}

const modalViews = {
  search: ['Tìm kiếm', `<div class="preview-form"><label>Từ khóa<input id="modalSearchInput" placeholder="Tìm kiếm sản phẩm, bài viết..."></label><p class="eyebrow">TỪ KHÓA PHỔ BIẾN</p><div class="search-tags"><button type="button" data-search-tag="Dưỡng ẩm">Dưỡng ẩm</button><button type="button" data-search-tag="Phục hồi">Phục hồi</button><button type="button" data-search-tag="Chống nắng">Chống nắng</button><button type="button" data-search-tag="Da nhạy cảm">Da nhạy cảm</button><button type="button" data-search-tag="Chống lão hóa">Chống lão hóa</button></div></div>`],
  account: ['Tài khoản khách hàng', ''],
  voucher: ['Mã ưu đãi chào mừng', `<section class="welcome-offer-card"><p class="eyebrow">ƯU ĐÃI CHÀO MỪNG KHÁCH HÀNG MỚI</p><strong class="welcome-offer-code">CHAO30</strong><p>Giảm 30% tiền hàng, tối đa 50.000₫ cho đơn từ 200.000₫.</p><p>Áp dụng cho đơn hàng đầu tiên, 1 lần/tài khoản; không áp dụng trên phí vận chuyển.</p><p class="welcome-offer-expiry">Hạn sử dụng: 14 ngày kể từ ngày tạo tài khoản. Nhập mã tại giỏ hàng hoặc bước thanh toán.</p><button class="btn btn-dark" type="button" data-view="register">Tạo tài khoản để nhận ưu đãi</button></section>`],
  orders: ['Lịch sử đặt hàng', '<p class="muted">Đang tải đơn hàng...</p>'],
  returns: ['Yêu cầu đổi trả', `<div class="preview-form"><p class="muted">Khu vực gửi yêu cầu đổi trả sẽ được cập nhật khi website triển khai chính thức.</p><label>Mã đơn hàng<input placeholder="Nhập mã đơn hàng"></label><label>Nội dung yêu cầu<textarea rows="3" placeholder="Mô tả yêu cầu của bạn"></textarea></label><button class="btn btn-dark" type="button">Gửi yêu cầu</button><small>Biểu mẫu minh họa, chưa gửi hoặc lưu thông tin.</small></div>`],
  login: ['Đăng nhập', `<form class="preview-form" data-auth-form="login"><label>Email<input name="email" type="email" autocomplete="email" required placeholder="email@example.com"></label><label>Mật khẩu<input name="password" type="password" autocomplete="current-password" required minlength="6"></label><button class="btn btn-dark" type="submit">Đăng nhập</button><p class="muted" data-auth-message></p><button type="button" class="text-link" data-view="forgotPassword">Quên mật khẩu?</button><button type="button" class="text-link" data-view="register">Tạo tài khoản</button></form>`],
  forgotPassword: ['Đặt lại mật khẩu', `<form class="preview-form" data-auth-form="forgot"><p class="muted">Nhập email tài khoản để nhận liên kết đặt lại mật khẩu.</p><label>Email<input name="email" type="email" autocomplete="email" required placeholder="email@example.com"></label><button class="btn btn-dark" type="submit">Gửi liên kết</button><p class="muted" data-auth-message></p><button type="button" class="text-link" data-view="login">Quay lại đăng nhập</button></form>`],
  resetPassword: ['Tạo mật khẩu mới', `<form class="preview-form" data-auth-form="reset-password"><label>Mật khẩu mới<input name="password" type="password" autocomplete="new-password" required minlength="6"></label><label>Nhập lại mật khẩu<input name="passwordConfirm" type="password" autocomplete="new-password" required minlength="6"></label><button class="btn btn-dark" type="submit">Cập nhật mật khẩu</button><p class="muted" data-auth-message></p></form>`],
  register: ['Tạo tài khoản', `<form class="preview-form" data-auth-form="register"><label>Họ và tên<input name="full_name" autocomplete="name" required maxlength="120" placeholder="Tên của bạn"></label><label>Số điện thoại<input name="phone" type="tel" inputmode="tel" autocomplete="tel" required pattern="[0-9+(). -]{9,18}" maxlength="18" placeholder="09xx xxx xxx"></label><label>Email<input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="email@example.com"></label><label>Mật khẩu<input name="password" type="password" autocomplete="new-password" required minlength="6"></label><button class="btn btn-dark" type="submit">Đăng ký</button><p class="muted" data-auth-message></p><button type="button" class="text-link" data-view="login">Đã có tài khoản? Đăng nhập</button></form>`],
  wishlist: ['Yêu thích', `<div class="modal-empty"><span>♡</span><p>Bạn chưa có sản phẩm yêu thích.</p></div>`],
  cart: ['Giỏ hàng', `<div class="freeship-demo"><strong>Ưu đãi vận chuyển</strong><div class="freeship-track"><span></span></div><small>Thêm sản phẩm để xem tiến trình ưu đãi vận chuyển (demo).</small></div><div class="modal-empty"><span>♡</span><p>Giỏ hàng hiện đang trống.</p><button class="btn btn-outline" type="button" data-navigate-products>Tiếp tục khám phá</button></div>`],
  checkout: ['Thanh toán', `<div class="preview-form"><p class="muted">Thông tin thanh toán sẽ được hiển thị tại đây khi có sản phẩm trong giỏ hàng.</p><label>Họ và tên<input placeholder="Tên người nhận"></label><label>Email<input type="email" placeholder="email@example.com"></label><label>Địa chỉ nhận hàng<input placeholder="Địa chỉ"></label><button class="btn btn-dark" type="button">Tiếp tục</button><small>Chỉ là giao diện minh họa, không phát sinh giao dịch.</small></div>`],
  product: ['Chi tiết sản phẩm', `<div class="detail-placeholder"><div class="detail-image">PRODUCT IMAGE AREA</div><div><p class="eyebrow">PRODUCT DETAIL TEMPLATE</p><h3>Tên sản phẩm</h3><p class="muted">Khu vực mô tả, thông tin và giá sản phẩm sẽ được bổ sung từ dữ liệu thật.</p><button class="btn btn-dark" type="button">Thêm vào giỏ</button></div></div>`],
  article: ['Chi tiết bài viết', `<div class="detail-placeholder"><div class="detail-image">ARTICLE COVER IMAGE</div><div><p class="eyebrow">ARTICLE DETAIL TEMPLATE</p><h3>Tiêu đề bài viết</h3><p class="muted">Ngày đăng · Danh mục</p><p class="muted">Khu vực nội dung bài viết sẽ được bổ sung sau.</p></div></div>`],
  admin: ['Admin Dashboard', `<div class="admin-preview"><aside><b>SKIN BY SARA</b><span>Tổng quan</span><span>Sản phẩm</span><span>Bài viết</span><span>Bộ sưu tập</span><span>Thương hiệu</span><span>Cài đặt</span></aside><div class="admin-main"><p class="eyebrow">OVERVIEW</p><h3>Dashboard</h3><div class="admin-cards"><div><small>SẢN PHẨM</small><b>—</b></div><div><small>BÀI VIẾT</small><b>—</b></div><div><small>ĐƠN HÀNG</small><b>—</b></div></div><p class="muted">Chưa có dữ liệu quản trị. Đây chỉ là bố cục giao diện, chưa có đăng nhập hoặc quyền quản trị.</p></div></div>`],
  products: ['Sản phẩm', `<div class="modal-empty"><span>✳</span><p>Sản phẩm sẽ được cập nhật trong thời gian tới.</p></div>`]
};
modalViews.brandStory = ['Câu chuyện thương hiệu SKIN BY SARA', `
  <article class="brand-story-content">
    <p class="brand-story-lead">SKIN BY SARA — Advanced Skincare được xây dựng từ một niềm tin giản dị: vẻ đẹp bền lâu bắt đầu khi ta hiểu và chăm sóc làn da bằng sự kiên nhẫn.</p>
    <div class="brand-story-grid">
      <section class="brand-story-section">
        <span class="brand-story-number">01</span>
        <div><h3>Sứ mệnh thương hiệu</h3><p>Chúng tôi mong muốn giúp việc chăm sóc da khoa học trở nên gần gũi và dễ hiểu hơn. Từ những thông tin rõ ràng, mỗi người có thể lựa chọn chu trình thiết thực, phù hợp với làn da và nhịp sống của mình — không cần nhiều bước hơn mức cần thiết.</p></div>
      </section>
      <section class="brand-story-section">
        <span class="brand-story-number">02</span>
        <div><h3>Triết lý chọn lọc sản phẩm</h3><p>Danh mục được tuyển chọn từ các thương hiệu chăm sóc da, dựa trên thông tin thành phần, công dụng và hướng dẫn sử dụng được công bố. Từ Retinol, Vitamin A đến Hyaluronic Acid (HA), mỗi hoạt chất có vai trò và cách dùng riêng; chúng tôi khuyến khích tìm hiểu kỹ, bắt đầu phù hợp với tình trạng da và làm theo hướng dẫn của từng sản phẩm.</p></div>
      </section>
      <section class="brand-story-section">
        <span class="brand-story-number">03</span>
        <div><h3>Cam kết về chất lượng</h3><p>SKIN BY SARA cam kết cung cấp sản phẩm chính hãng, quan tâm đến nguồn gốc và tình trạng sản phẩm khi đến tay khách hàng, đồng thời trình bày thông tin một cách minh bạch. Nếu cần xác nhận về sản phẩm hoặc cách sử dụng, đội ngũ luôn sẵn sàng hỗ trợ trước và sau khi mua.</p></div>
      </section>
      <section class="brand-story-section">
        <span class="brand-story-number">04</span>
        <div><h3>Lời nhắn từ đội ngũ</h3><p>Cảm ơn bạn đã để SKIN BY SARA đồng hành trên hành trình chăm sóc bản thân. Làn da mỗi người đều khác nhau; hãy lắng nghe làn da, kiên nhẫn với những thay đổi nhỏ và tìm tư vấn chuyên môn khi có dấu hiệu bất thường. Chúng tôi ở đây để cùng bạn chọn lựa nhẹ nhàng hơn.</p></div>
      </section>
    </div>
    <p class="brand-story-note">Thông tin trên website mang tính tham khảo và không thay thế tư vấn, chẩn đoán hoặc điều trị từ chuyên gia y tế.</p>
  </article>`];
const policyViews = {
  returns: ['Chính sách đổi trả & hoàn tiền', `
    <article class="policy-content">
      <section>
        <h3>Thời hạn và điều kiện đổi trả</h3>
        <p>SKIN BY SARA hỗ trợ tiếp nhận yêu cầu trong vòng 7 ngày kể từ ngày khách hàng nhận hàng nếu sản phẩm bị lỗi do nhà sản xuất, hư hỏng trong quá trình vận chuyển hoặc gây kích ứng có xác nhận phù hợp.</p>
        <ul>
          <li>Vui lòng cung cấp mã đơn hàng, hình ảnh/video tình trạng sản phẩm và bao bì để cửa hàng kiểm tra.</li>
          <li>Với trường hợp kích ứng, vui lòng ngừng sử dụng và cung cấp thông tin xác nhận hoặc tư vấn từ cơ sở y tế/chuyên môn.</li>
          <li>Sản phẩm và quà tặng kèm (nếu có) cần được gửi lại để đối chiếu; cửa hàng sẽ hướng dẫn cách đóng gói và gửi hàng.</li>
        </ul>
        <p>Chính sách này không áp dụng cho trường hợp đổi ý, bảo quản hoặc sử dụng sai hướng dẫn, hay sản phẩm không còn đủ căn cứ xác minh. Mỗi yêu cầu được xem xét theo tình trạng thực tế.</p>
      </section>
      <section>
        <h3>Phí gửi hàng và hoàn tiền</h3>
        <p>SKIN BY SARA chịu phí vận chuyển đổi trả khi lỗi được xác nhận thuộc về sản phẩm hoặc quá trình giao hàng. Trường hợp khác, phí gửi trả do khách hàng chi trả và sẽ được thông báo trước.</p>
        <p>Sau khi nhận và kiểm tra sản phẩm, cửa hàng sẽ xác nhận phương án đổi sản phẩm hoặc hoàn tiền. Khoản hoàn được xử lý về phương thức thanh toán ban đầu (hoặc phương thức hai bên thống nhất) trong khoảng 5–10 ngày làm việc; thời gian thực nhận có thể phụ thuộc ngân hàng/đơn vị thanh toán.</p>
      </section>
      <section>
        <h3>Cách gửi yêu cầu</h3>
        <p>Liên hệ SKIN BY SARA qua email <a href="mailto:thuongnguyenthihoai24@gmail.com">thuongnguyenthihoai24@gmail.com</a> hoặc số <a href="tel:0382627328">0382 627 328</a>, kèm mã đơn hàng và mô tả vấn đề. Vui lòng chờ hướng dẫn trước khi gửi sản phẩm.</p>
      </section>
    </article>`],
  shipping: ['Chính sách giao hàng', `
    <article class="policy-content">
      <section>
        <h3>Phí và ưu đãi vận chuyển</h3>
        <p>Miễn phí giao hàng cho đơn hàng có giá trị từ 500.000đ. Đơn dưới mức này áp dụng phí vận chuyển tạm tính 30.000đ; cửa hàng sẽ xác nhận lại nếu địa chỉ hoặc điều kiện giao nhận làm thay đổi cước.</p>
      </section>
      <section>
        <h3>Thời gian giao dự kiến</h3>
        <p>Đơn hàng thường được xử lý trong 1–2 ngày làm việc sau khi xác nhận. Thời gian vận chuyển dự kiến là 2–5 ngày làm việc ở khu vực thuận lợi; địa chỉ xa, hải đảo, dịp cao điểm hoặc thời tiết bất lợi có thể cần thêm thời gian. Đây là thời gian tham khảo và có thể thay đổi theo đơn vị vận chuyển.</p>
        <p>Khách hàng vui lòng cung cấp chính xác số điện thoại và địa chỉ. Khi nhận hàng, hãy kiểm tra tình trạng kiện hàng; nếu có dấu hiệu móp, rách hoặc thất lạc sản phẩm, hãy chụp ảnh và liên hệ cửa hàng sớm để được hỗ trợ.</p>
      </section>
      <section>
        <h3>Hỗ trợ đơn hàng</h3>
        <p>Nếu cần cập nhật địa chỉ hoặc hỏi tình trạng giao hàng, vui lòng liên hệ <a href="mailto:thuongnguyenthihoai24@gmail.com">thuongnguyenthihoai24@gmail.com</a> hoặc <a href="tel:0382627328">0382 627 328</a> và cung cấp mã đơn hàng. Địa chỉ chỉ có thể thay đổi trước khi đơn được bàn giao cho đơn vị vận chuyển.</p>
      </section>
    </article>`],
  privacy: ['Chính sách bảo mật thông tin', `
    <article class="policy-content">
      <section>
        <h3>Thông tin được thu thập và mục đích sử dụng</h3>
        <p>SKIN BY SARA chỉ yêu cầu thông tin cần thiết để xử lý đơn hàng, giao nhận, chăm sóc khách hàng và duy trì tài khoản, như họ tên, số điện thoại, email, địa chỉ nhận hàng và lịch sử giao dịch.</p>
        <p>Thông tin được sử dụng để xác nhận/giao đơn, hỗ trợ sau mua, xử lý đổi trả và gửi cập nhật liên quan đến dịch vụ. Lời nhắn gửi qua biểu mẫu liên hệ được lưu trong hệ thống để nhân viên tiếp nhận và phản hồi yêu cầu. Khách hàng có thể liên hệ cửa hàng để cập nhật hoặc yêu cầu xóa thông tin tài khoản, trong phạm vi không trái với nghĩa vụ lưu trữ theo quy định.</p>
      </section>
      <section>
        <h3>Bảo mật và chia sẻ thông tin</h3>
        <p>Chúng tôi áp dụng các biện pháp phù hợp để hạn chế truy cập, sử dụng hoặc tiết lộ trái phép. Thông tin chỉ được chia sẻ ở mức cần thiết với đơn vị vận chuyển, thanh toán hoặc nhà cung cấp hỗ trợ vận hành để hoàn tất dịch vụ; hoặc khi pháp luật/cơ quan có thẩm quyền yêu cầu.</p>
        <p>SKIN BY SARA không bán thông tin cá nhân của khách hàng. Không phương thức truyền hoặc lưu trữ điện tử nào có thể bảo đảm an toàn tuyệt đối, nhưng chúng tôi nỗ lực bảo vệ dữ liệu và xử lý sự cố phù hợp.</p>
      </section>
      <section>
        <h3>Liên hệ về quyền riêng tư</h3>
        <p>Để xem, chỉnh sửa hoặc hỏi về việc sử dụng dữ liệu cá nhân, vui lòng gửi email đến <a href="mailto:thuongnguyenthihoai24@gmail.com">thuongnguyenthihoai24@gmail.com</a>. Chính sách có thể được cập nhật khi cách vận hành hoặc yêu cầu pháp luật thay đổi; phiên bản mới sẽ được đăng tại đây.</p>
      </section>
    </article>`],
  terms: ['Điều khoản dịch vụ', `
    <article class="policy-content">
      <section>
        <h3>Đặt hàng và thông tin sản phẩm</h3>
        <p>Khi gửi đơn hàng, khách hàng xác nhận thông tin liên hệ, địa chỉ và sản phẩm đã chọn là chính xác. Đơn chỉ được xem là xác nhận sau khi SKIN BY SARA liên hệ hoặc gửi thông báo chấp nhận đơn. Chúng tôi có thể liên hệ để xác minh, điều chỉnh hoặc hủy đơn nếu thông tin thiếu, sản phẩm hết hàng hoặc có sai sót hiển thị.</p>
        <p>Giá, hình ảnh, thành phần và tình trạng hàng được cung cấp để tham khảo và có thể thay đổi. Nếu phát hiện sai lệch ảnh hưởng đến đơn, cửa hàng sẽ thông báo để khách hàng xác nhận trước khi tiếp tục.</p>
      </section>
      <section>
        <h3>Sử dụng sản phẩm chăm sóc da</h3>
        <p>Sản phẩm mỹ phẩm không thay thế tư vấn, chẩn đoán hoặc điều trị y tế. Vui lòng đọc hướng dẫn và thành phần, thử trên vùng da nhỏ trước khi sử dụng; ngừng dùng và tìm tư vấn chuyên môn nếu có phản ứng bất thường. Hiệu quả có thể khác nhau tùy cơ địa.</p>
      </section>
      <section>
        <h3>Thanh toán, hỗ trợ và cập nhật điều khoản</h3>
        <p>Khách hàng có trách nhiệm thanh toán theo phương thức đã xác nhận và kiểm tra hàng khi nhận. Các yêu cầu sau mua được xử lý theo chính sách đổi trả, hoàn tiền và giao hàng được công bố trên website.</p>
        <p>Việc tiếp tục sử dụng website đồng nghĩa khách hàng đã đọc các điều khoản này. SKIN BY SARA có thể cập nhật nội dung khi cần; thay đổi sẽ có hiệu lực khi được đăng tải. Nếu có thắc mắc, vui lòng liên hệ <a href="mailto:thuongnguyenthihoai24@gmail.com">thuongnguyenthihoai24@gmail.com</a>.</p>
      </section>
    </article>`]
};
let modalCloseTimer=null;
function showModal(){
  if(modalCloseTimer){clearTimeout(modalCloseTimer);modalCloseTimer=null;}
  modalBackdrop.classList.remove('is-closing');
  modalBackdrop.removeAttribute('aria-hidden');
  modalBackdrop.hidden=false;
}
function openModal(key) {
  modalBackdrop.classList.remove('product-modal-open');
  $('.modal').classList.remove('checkout-modal');
  $('.modal').classList.remove('blog-article-modal');
  $('.modal').classList.remove('policy-modal');
  $('.modal').classList.remove('brand-story-modal');
  const item = modalViews[key] || ['Khu vực giao diện', '<p class="muted">Nội dung sẽ được cập nhật sau.</p>'];
  modalTitle.textContent = item[0]; modalContent.innerHTML = item[1];
  if (key === 'brandStory') $('.modal').classList.add('brand-story-modal');
  if (key === 'account') renderAccountMenu();
  if (key === 'orders') loadOrderHistory();
  showModal();
}

function openPolicyModal(key) {
  const policy = policyViews[key];
  if (!policy) return;
  modalBackdrop.classList.remove('product-modal-open');
  $('.modal').classList.remove('checkout-modal', 'blog-article-modal');
  $('.modal').classList.add('policy-modal');
  modalTitle.textContent = policy[0];
  modalContent.innerHTML = policy[1];
  showModal();
}

document.querySelectorAll('[data-footer-view]').forEach(button => {
  button.addEventListener('click', () => {
    const view = button.dataset.footerView;
    if (view === 'login') openModal('account');
    else openModal(view);
  });
});
document.querySelectorAll('[data-footer-policy]').forEach(button => {
  button.addEventListener('click', () => openPolicyModal(button.dataset.footerPolicy));
});
document.querySelector('[data-open-brand-story]')?.addEventListener('click', () => openModal('brandStory'));

document.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => openModal(el.dataset.go)));
modalContent.addEventListener('click', async e => {
  const target=e.target.closest('[data-view]');
  if(target){openModal(target.dataset.view);return;}
  if(e.target.closest('[data-sign-out]')){
    const {error}=await supabase.auth.signOut();
    if(error)alert(error.message);else{authUser=null;currentProfile=null;openModal('account');}
  }
});
document.addEventListener('submit',async event=>{
  const form=event.target.closest('[data-auth-form]');
  if(!form)return;
  event.preventDefault();
  const values=Object.fromEntries(new FormData(form));
  const message=form.querySelector('[data-auth-message]');
  const submit=form.querySelector('[type="submit"]');
  submit.disabled=true;message.textContent='Đang xử lý...';
  try{
    if(form.dataset.authForm==='register'){
      const fullName=String(values.full_name||'').trim(),phone=String(values.phone||'').trim();
      if(fullName.length<2||fullName.length>120||!/^[0-9+(). -]{9,18}$/.test(phone)||phone.replace(/\D/g,'').length<9)throw new Error('Vui lòng nhập họ tên và số điện thoại hợp lệ.');
      const {data,error}=await supabase.auth.signUp({email:String(values.email||'').trim().toLowerCase(),password:values.password,options:{data:{full_name:fullName,phone}}});
      if(error)throw error;
      if(data.user&&data.session){
        const {error:profileError}=await supabase.from('profiles').upsert({id:data.user.id,full_name:fullName,phone},{onConflict:'id'});
        if(profileError)throw profileError;
      }
      const expiry=data.user?.created_at?new Date(new Date(data.user.created_at).getTime()+14*24*60*60*1000).toISOString():null;
      if(data.session){
        authUser=data.user;await loadProfile(authUser);
        modalTitle.textContent='Chào mừng đến SKIN BY SARA';
        modalContent.innerHTML=sbsWelcomeOfferMarkup(expiry);
      }else{
        message.innerHTML='Đã tạo tài khoản. Hãy xác nhận email rồi đăng nhập.'+sbsWelcomeOfferMarkup(expiry,true);
      }
    }else if(form.dataset.authForm==='forgot'){
      const email=String(values.email||'').trim().toLowerCase();
      const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:new URL('/index.html',location.origin).href});
      if(error)throw error;
      message.textContent='Nếu email này đã đăng ký, liên kết đặt lại mật khẩu sẽ được gửi đến hộp thư.';
    }else if(form.dataset.authForm==='reset-password'){
      if(values.password!==values.passwordConfirm)throw new Error('Hai mật khẩu chưa khớp.');
      const {error}=await supabase.auth.updateUser({password:values.password});
      if(error)throw error;
      message.textContent='Mật khẩu đã được cập nhật. Bạn có thể tiếp tục sử dụng tài khoản.';
    }else{
      const {data,error}=await supabase.auth.signInWithPassword({email:values.email,password:values.password});
      if(error)throw error;
      authUser=data.user;await loadProfile(authUser);openModal('account');
    }
  }catch(error){message.textContent=error.message||'Không thể hoàn tất yêu cầu.';}
  finally{submit.disabled=false;}
});
function closeModal() {
  if(modalBackdrop.hidden||modalBackdrop.classList.contains('is-closing'))return;
  modalBackdrop.setAttribute('aria-hidden','true');
  modalBackdrop.classList.add('is-closing');
  const finishClose=()=>{
    modalBackdrop.hidden=true;
    modalBackdrop.classList.remove('is-closing','product-modal-open');
    $('.modal').classList.remove('blog-article-modal','checkout-modal','policy-modal','brand-story-modal');
    modalBackdrop.removeAttribute('aria-hidden');
    modalCloseTimer=null;
  };
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){finishClose();return;}
  modalCloseTimer=setTimeout(finishClose,500);
}
$('#modalClose').addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', e => { if (e.target === modalBackdrop) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modalBackdrop.hidden) closeModal(); });
$('#contactForm').addEventListener('submit', async e => {
  e.preventDefault();
  const form=e.currentTarget,submitButton=form.querySelector('[type="submit"]'),status=$('#contactStatus');
  const values=new FormData(form);
  const name=String(values.get('name')||'').trim();
  const email=String(values.get('email')||'').trim().toLowerCase();
  const message=String(values.get('message')||'').trim();
  if(submitButton.disabled)return;
  if(name.length<2||name.length>120||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||message.length<1||message.length>3000){
    status.textContent='Vui lòng kiểm tra họ tên, email hợp lệ và lời nhắn (tối đa 3.000 ký tự).';return;
  }
  submitButton.disabled=true;
  status.textContent='Đang gửi lời nhắn…';
  try{
    const {error}=await supabase.from('contacts').insert({name,email,message});
    if(error)throw error;
    form.reset();
    status.textContent='Cảm ơn bạn! Lời nhắn đã được gửi thành công đến SKIN BY SARA.';
  }catch(error){
    console.error('Không gửi được lời nhắn liên hệ:',error);
    status.textContent='Chưa gửi được lời nhắn. Vui lòng thử lại hoặc gọi 0382 627 328 / email thuongnguyenthihoai24@gmail.com.';
  }finally{
    submitButton.disabled=false;
  }
});


// The support chat provides automated guidance; direct contact details are available for staff replies.
const chatLauncher = $('#chatLauncher');
const sellerChat = $('#sellerChat');
const chatClose = $('#chatClose');
const chatMessages = $('#chatMessages');
let chatCloseTimer=null;

function toggleSellerChat(forceOpen) {
  const isOpen=chatLauncher.getAttribute('aria-expanded')==='true';
  const shouldOpen=typeof forceOpen==='boolean'?forceOpen:!isOpen;
  if(chatCloseTimer){clearTimeout(chatCloseTimer);chatCloseTimer=null;}
  if(shouldOpen){
    sellerChat.hidden=false;
    sellerChat.classList.remove('is-closing');
    sellerChat.removeAttribute('aria-hidden');
    chatLauncher.setAttribute('aria-expanded','true');
    return;
  }
  if(sellerChat.hidden)return;
  sellerChat.setAttribute('aria-hidden','true');
  sellerChat.classList.add('is-closing');
  chatLauncher.setAttribute('aria-expanded', String(shouldOpen));
  const finishClose=()=>{
    sellerChat.hidden=true;
    sellerChat.classList.remove('is-closing');
    sellerChat.removeAttribute('aria-hidden');
    chatCloseTimer=null;
  };
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){finishClose();return;}
  chatCloseTimer=setTimeout(finishClose,500);
}
chatLauncher.addEventListener('click', () => toggleSellerChat());
chatClose.addEventListener('click', () => toggleSellerChat(false));

function addChatMessage(message, sender) {
  const bubble = document.createElement('div');
  bubble.className = `chat-message ${sender}`;
  bubble.textContent = message;
  const time = document.createElement('span');
  time.className = 'chat-time';
  time.textContent = sender === 'visitor' ? 'Bạn · Vừa xong' : 'SKIN BY SARA · Trả lời tự động';
  bubble.appendChild(time);
  chatMessages.appendChild(bubble);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}
// Skin Routine Quiz — local demo only, no diagnosis or medical advice.
const quizQuestions = [
 {title:'Bước 1 · Loại da của bạn?',options:['Da dầu','Da khô','Da hỗn hợp','Da thường','Da nhạy cảm']},
 {title:'Bước 2 · Vấn đề da bạn quan tâm?',options:['Thiếu ẩm / khô căng','Dễ đỏ / cần phục hồi','Thâm sạm / không đều màu','Nếp nhăn / kém săn chắc','Mụn / bít tắc']},
 {title:'Bước 3 · Mức độ sử dụng treatment?',options:['Chưa từng sử dụng','Thỉnh thoảng','Đang sử dụng thường xuyên']}
];
let quizStep=0, quizAnswers=[];
function renderQuiz(){
 const content = quizStep<3
 ? `<div class="quiz-steps">${[0,1,2].map((n)=>`<span class="${n<=quizStep?'active':''}"></span>`).join('')}</div><h3>${quizQuestions[quizStep].title}</h3><div class="quiz-options">${quizQuestions[quizStep].options.map((o,i)=>`<button type="button" data-quiz-option="${i}" aria-pressed="${quizAnswers[quizStep]===o}">${o}</button>`).join('')}</div><div class="modal-actions"><button type="button" class="btn btn-outline" data-quiz-back ${quizStep===0?'disabled':''}>Quay lại</button><button type="button" class="btn btn-dark" data-quiz-next ${!quizAnswers[quizStep]?'disabled':''}>${quizStep===2?'Xem gợi ý':'Tiếp tục'}</button></div>`
 : `<div class="quiz-result"><span class="demo-label">GỢI Ý THAM KHẢO · DEMO</span><h3>Chu trình chăm sóc mẫu</h3><p><strong>Buổi sáng:</strong> Làm sạch dịu nhẹ → dưỡng ẩm phù hợp → kem chống nắng.</p><p><strong>Buổi tối:</strong> Làm sạch → sản phẩm dưỡng phục hồi → dưỡng ẩm.</p><p><strong>Điều chỉnh:</strong> Ưu tiên nhu cầu “${quizAnswers[1]}”, lưu ý đặc điểm “${quizAnswers[0]}” và mức sử dụng treatment: “${quizAnswers[2]}”. Bắt đầu từ từ, theo dõi phản ứng da và tham khảo chuyên gia khi cần.</p><button type="button" class="btn btn-outline" data-quiz-restart>Làm lại trắc nghiệm</button></div>`;
 modalContent.innerHTML=content;
}
function openRoutineQuiz(){quizStep=0;quizAnswers=[];modalTitle.textContent='Khám phá chu trình của bạn';renderQuiz();showModal();}
$('#openRoutineQuiz')?.addEventListener('click',openRoutineQuiz);
modalContent.addEventListener('click',event=>{
 const option=event.target.closest('[data-quiz-option]');
 if(option){quizAnswers[quizStep]=quizQuestions[quizStep].options[Number(option.dataset.quizOption)];renderQuiz();return;}
 if(event.target.closest('[data-quiz-next]')){if(quizAnswers[quizStep]){quizStep++;renderQuiz();}return;}
 if(event.target.closest('[data-quiz-back]')){quizStep=Math.max(0,quizStep-1);renderQuiz();return;}
 if(event.target.closest('[data-quiz-restart]')){openRoutineQuiz();return;}
 if(event.target.closest('[data-navigate-products]')){closeModal();showPage('products');return;}
 const tag=event.target.closest('[data-search-tag]');
 if(tag){const input=$('#modalSearchInput');if(input)input.value=tag.dataset.searchTag;}
});
document.querySelectorAll('.quick-chips button').forEach(button=>button.addEventListener('click',()=>{
 const question=button.dataset.quickQuestion;
 addChatMessage(question,'visitor');
 const directSupport='Để được hỗ trợ trực tiếp, gọi 0382 627 328, email thuongnguyenthihoai24@gmail.com hoặc nhắn Zalo 0382 627 328.';
 const replies={
  sensitive:'Với làn da nhạy cảm, bạn có thể ưu tiên quy trình tối giản: làm sạch dịu nhẹ, dưỡng ẩm và chống nắng. Đây là gợi ý chung, không thay thế tư vấn chuyên môn; hãy thử sản phẩm mới trên vùng da nhỏ trước khi dùng rộng rãi.',
  shipping:'Bạn có thể xem chính sách giao hàng và đổi trả tại mục Chính sách ở chân trang.',
  order:'Để được hỗ trợ kiểm tra đơn hàng, vui lòng cung cấp mã đơn khi liên hệ cửa hàng.'
 };
 addChatMessage(`${replies[button.dataset.reply]||'Cảm ơn bạn đã quan tâm.'} ${directSupport}`,'seller');
}));

/* Product catalog data and interactions */
let SBS_PRODUCTS = [];
let productDataSource = 'sample';
const heroProductImage=document.getElementById('heroProductImage');
const heroProductCaption=document.getElementById('heroProductCaption');
const heroProductArt=document.querySelector('.hero-product-art');
const homeCarousel=document.getElementById('homeCarousel');
const homeProductGrid=document.getElementById('homeProductGrid');
const gentleMotionQuery=window.matchMedia('(prefers-reduced-motion: reduce)');
let homeFeaturedIds=[];
const homeCarouselProgress=document.getElementById('homeCarouselProgress'),homeCarouselLabel=document.getElementById('homeCarouselLabel');
let homeCarouselIndex=0,homeCarouselTimer=null,homeCarouselResetTimer=null,homeCarouselRenderedCount=0,homeCarouselHovered=false;
function homeCarouselVisibleCount(){return window.matchMedia('(max-width:560px)').matches?1:window.matchMedia('(max-width:950px)').matches?2:4}
function sbsProductOriginalPrice(product){
 const currentPrice=Number(product.price);
 if(product.price==null||!Number.isFinite(currentPrice))return null;
 const candidates=[product.originalPrice,product.original_price,product.compareAtPrice,product.compare_at_price,product.regularPrice,product.regular_price];
 for(const candidate of candidates){
  if(candidate==null||candidate==='')continue;
  const amount=Number(candidate);
  if(Number.isFinite(amount)&&amount>currentPrice)return amount;
 }
 return null;
}
function sbsProductPriceMarkup(product,priceClass){
 const originalPrice=sbsProductOriginalPrice(product);
 const currentPriceClass=priceClass+(originalPrice===null?'':' '+priceClass+'--sale');
 return '<span class="product-price-stack"><span class="'+currentPriceClass+'">'+product.priceText+'</span>'+
  (originalPrice===null?'':'<del class="product-price-original">'+sbsMoney(originalPrice)+'</del>')+'</span>';
}
function sbsProductBadgeMarkup(product){
 const values=[];
 ['badge','badges','label','labels','status','statuses','productStatus','product_status','tag','tags'].forEach(key=>{
  const value=product[key];
  if(Array.isArray(value))values.push(...value);
  else if(typeof value==='string')values.push(value);
 });
 const statuses=new Set(values.map(value=>String(value).trim().toLocaleLowerCase('en').replace(/[_-]+/g,' ').replace(/\s+/g,' ')));
 const flagEnabled=keys=>keys.some(key=>[true,1,'true','1','yes','on'].includes(typeof product[key]==='string'?product[key].trim().toLocaleLowerCase('en'):product[key]));
 const hasStatus=values=>values.some(value=>statuses.has(value));
 const badgeDefinitions=[
  {label:'Best Seller',className:'best-seller',statuses:['best seller','bestseller'],flags:['isBestSeller','bestSeller','is_best_seller']},
  {label:'New Arrival',className:'new-arrival',statuses:['new arrival','new','new product'],flags:['isNewArrival','newArrival','is_new_arrival']},
  {label:'Hot Deal',className:'hot-deal',statuses:['hot deal','sale','on sale','discount'],flags:['isHotDeal','hotDeal','is_hot_deal']}
 ];
 const badges=badgeDefinitions.filter(badge=>hasStatus(badge.statuses)||flagEnabled(badge.flags));
 if(sbsProductOriginalPrice(product)!==null&&!badges.some(badge=>badge.className==='hot-deal'))badges.push(badgeDefinitions[2]);
 return badges.length?'<div class="product-badges" role="list" aria-label="Nhãn sản phẩm">'+badges.map(badge=>'<span class="product-badge product-badge--'+badge.className+'" role="listitem">'+badge.label+'</span>').join('')+'</div>':'';
}
function homeCarouselCardMarkup(id,isClone=false,staggerIndex=0){
 const product=SBS_PRODUCTS.find(item=>item.id===id);if(!product)return '';
 const hidden=isClone?' aria-hidden="true"':'',tabindex=isClone?' tabindex="-1"':'';
 const purchaseDisabled=productDataSource==='live'?'':' disabled title="Chờ xác nhận dữ liệu sản phẩm từ cửa hàng"';
 const stagger=isClone?'':' data-reveal-delay="'+Math.min(staggerIndex,7)*80+'"';
 const badges=sbsProductBadgeMarkup(product);
 return '<article class="home-product-card"'+hidden+stagger+'><div class="home-product-media"><button type="button" class="home-product-image-button" data-home-detail="'+product.id+'" aria-label="Xem '+product.name+'"'+tabindex+'><span class="home-product-image-frame"><img src="'+product.img+'" alt="'+product.name+'" loading="lazy"></span></button>'+badges+'<button type="button" class="product-heart" data-product-heart="'+product.id+'" aria-label="'+(sbsWishlist.has(String(product.id))?'Bỏ yêu thích ':'Thêm vào yêu thích ')+product.name+'" aria-pressed="'+sbsWishlist.has(String(product.id))+'"'+tabindex+'>'+(sbsWishlist.has(String(product.id))?'♥':'♡')+'</button><button type="button" class="product-quick-view" data-home-detail="'+product.id+'" aria-label="Xem nhanh '+product.name+'"'+tabindex+'>Xem nhanh <span aria-hidden="true">↗</span></button></div><div class="home-product-info"><span class="home-product-category">'+product.cat+'</span><h3 class="home-product-title"><button class="home-product-title-link" type="button" data-home-detail="'+product.id+'"'+tabindex+'>'+product.name+'</button></h3><div class="home-product-bottom">'+sbsProductPriceMarkup(product,'home-product-price')+'<span class="home-product-actions"><button class="home-product-add" type="button" data-product-add="'+product.id+'"'+tabindex+purchaseDisabled+'>Thêm vào giỏ</button></span></div></div></article>';
}
function updateHomeCarousel(){
 if(!homeProductGrid)return;
 const length=homeFeaturedIds.length,count=homeCarouselVisibleCount();
 if(!length){homeProductGrid.style.transform='translateX(0px)';if(homeCarouselProgress)homeCarouselProgress.style.transform='scaleX(0)';if(homeCarouselLabel)homeCarouselLabel.textContent='00 / 00';return;}
 const card=homeProductGrid.querySelector('.home-product-card');if(!card)return;
 const gap=parseFloat(getComputedStyle(homeProductGrid).gap)||0,step=card.getBoundingClientRect().width+gap;
 const visualIndex=homeCarouselIndex<0?count-1:homeCarouselIndex>=length?count+length:count+homeCarouselIndex;
 const displayIndex=((homeCarouselIndex%length)+length)%length;
 homeProductGrid.style.transform='translateX('+(-visualIndex*step)+'px)';
 if(homeCarouselProgress)homeCarouselProgress.style.transform='scaleX('+((displayIndex+1)/length)+')';
 if(homeCarouselLabel)homeCarouselLabel.textContent=String(displayIndex+1).padStart(2,'0')+' / '+String(length).padStart(2,'0');
}
function resetHomeCarouselWrap(){
 const length=homeFeaturedIds.length;
 if(!homeProductGrid||!length||(homeCarouselIndex!==-1&&homeCarouselIndex!==length))return;
 if(homeCarouselResetTimer){clearTimeout(homeCarouselResetTimer);homeCarouselResetTimer=null;}
 homeCarouselIndex=homeCarouselIndex===-1?length-1:0;
 homeProductGrid.classList.remove('is-sliding');
 homeProductGrid.style.transition='none';
 updateHomeCarousel();
 void homeProductGrid.offsetWidth;
 homeProductGrid.style.transition='';
}
function scheduleHomeCarouselWrapReset(){if(homeCarouselResetTimer)clearTimeout(homeCarouselResetTimer);homeCarouselResetTimer=setTimeout(resetHomeCarouselWrap,500);}
function advanceHomeCarousel(direction=1){
 const length=homeFeaturedIds.length;if(length<2)return;
 if(homeCarouselIndex===-1||homeCarouselIndex===length)resetHomeCarouselWrap();
 homeProductGrid.classList.remove('is-sliding');
 void homeProductGrid.offsetWidth;
 homeProductGrid.classList.add('is-sliding');
 if(direction>0&&homeCarouselIndex===length-1){homeCarouselIndex=length;updateHomeCarousel();scheduleHomeCarouselWrapReset();return;}
 if(direction<0&&homeCarouselIndex===0){homeCarouselIndex=-1;updateHomeCarousel();scheduleHomeCarouselWrapReset();return;}
 homeCarouselIndex=(homeCarouselIndex+direction+length)%length;updateHomeCarousel();
}
function stopHomeCarouselAutoplay(){if(homeCarouselTimer){clearInterval(homeCarouselTimer);homeCarouselTimer=null;}}
function startHomeCarouselAutoplay(){
 stopHomeCarouselAutoplay();
 if(homeCarouselHovered||homeFeaturedIds.length<2)return;
 homeCarouselTimer=setInterval(()=>advanceHomeCarousel(1),3000);
}
function sbsRenderHomeHighlights(){
 if(!homeProductGrid)return;
 if(homeCarouselResetTimer){clearTimeout(homeCarouselResetTimer);homeCarouselResetTimer=null;}
 homeCarouselIndex=homeFeaturedIds.length?((homeCarouselIndex%homeFeaturedIds.length)+homeFeaturedIds.length)%homeFeaturedIds.length:0;
 const count=homeCarouselVisibleCount(),length=homeFeaturedIds.length;
 const leadingIds=length?Array.from({length:count},(_,index)=>homeFeaturedIds[(length-count+index%length+length)%length]):[];
 const trailingIds=length?Array.from({length:count},(_,index)=>homeFeaturedIds[index%length]):[];
 homeProductGrid.classList.remove('is-sliding');
 homeProductGrid.style.transition='none';
 homeProductGrid.innerHTML=leadingIds.map(id=>homeCarouselCardMarkup(id,true)).concat(homeFeaturedIds.map((id,index)=>homeCarouselCardMarkup(id,false,index)),trailingIds.map(id=>homeCarouselCardMarkup(id,true))).join('');
 homeCarouselRenderedCount=count;
 if(length)observeGentleCards();
 updateHomeCarousel();
 void homeProductGrid.offsetWidth;
 homeProductGrid.style.transition='';
 startHomeCarouselAutoplay();
}
homeProductGrid?.addEventListener('animationend',event=>{
 if(event.target===homeProductGrid&&event.animationName==='home-carousel-fade')homeProductGrid.classList.remove('is-sliding');
});
homeProductGrid?.addEventListener('transitionend',event=>{
 if(event.target===homeProductGrid&&event.propertyName==='transform')resetHomeCarouselWrap();
});
function homeCarouselPauseTarget(target){return target instanceof Element?target.closest('.home-product-card,.carousel-arrow'):null}
homeCarousel?.addEventListener('pointerover',event=>{
 const target=homeCarouselPauseTarget(event.target);
 if(target&&!target.contains(event.relatedTarget)){homeCarouselHovered=true;stopHomeCarouselAutoplay();}
});
homeCarousel?.addEventListener('pointerout',event=>{
 const target=homeCarouselPauseTarget(event.target),next=homeCarouselPauseTarget(event.relatedTarget);
 if(target&&!target.contains(event.relatedTarget)&&!next){homeCarouselHovered=false;startHomeCarouselAutoplay();}
});
document.getElementById('homeCarouselNext')?.addEventListener('click',()=>{stopHomeCarouselAutoplay();advanceHomeCarousel(1);if(!homeCarouselHovered)startHomeCarouselAutoplay();});
document.getElementById('homeCarouselPrev')?.addEventListener('click',()=>{stopHomeCarouselAutoplay();advanceHomeCarousel(-1);if(!homeCarouselHovered)startHomeCarouselAutoplay();});
window.addEventListener('resize',()=>{if(homeCarouselVisibleCount()!==homeCarouselRenderedCount){sbsRenderHomeHighlights();return;}updateHomeCarousel();});
homeProductGrid?.addEventListener('click',event=>{const button=event.target.closest('[data-home-detail]');if(button)sbsOpenDetail(button.dataset.homeDetail);});
homeProductGrid?.addEventListener('click',event=>{
 const button=event.target.closest('[data-product-add]');
 if(!button)return;
 sbsAddCart(button.dataset.productAdd);
 button.textContent='Đã thêm ✓';
 setTimeout(()=>{if(button.isConnected)button.textContent='Thêm vào giỏ';},900);
});
homeProductGrid?.addEventListener('click',event=>{
 const button=event.target.closest('[data-product-heart]');
 if(button)sbsToggleWish(button.dataset.productHeart);
});

let gentleMotionObserver=null,gentleMotionFailsafeTimer=null;
function syncLazyImageLoading(root=document){
 root.querySelectorAll('img[loading="lazy"]').forEach(image=>{
  image.classList.toggle('is-image-loading',!image.complete);
 });
}
function clearLazyImageLoading(event){
 const image=event.target;
 if(image instanceof HTMLImageElement&&image.loading==='lazy')image.classList.remove('is-image-loading');
}
document.addEventListener('load',clearLazyImageLoading,true);
document.addEventListener('error',clearLazyImageLoading,true);
function animateContentUpdate(element){
 if(!element||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 element.classList.remove('is-updating');
 void element.offsetWidth;
 element.classList.add('is-updating');
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(element.isConnected)element.classList.remove('is-updating');
 }));
}
function observeGentleCards(){
 const activePage=document.querySelector('.page-view.is-active');
 if(activePage)syncLazyImageLoading(activePage);
 const elements=document.querySelectorAll('.page-view.is-active > section:not(.hero),.page-view.is-active .hero-copy>.eyebrow,.page-view.is-active .hero-copy>h1,.page-view.is-active .hero-copy>.hero-desc,.page-view.is-active .hero-copy>.hero-buttons,.page-view.is-active .hero-product-art,.page-view.is-active .hero-index,.page-view.is-active .section-heading,.page-view.is-active .trust-item,.page-view.is-active .home-need-card,.page-view.is-active .home-product-card:not([aria-hidden="true"]),.page-view.is-active .product-card,.page-view.is-active .blog-card,.page-view.is-active .collection-card,.page-view.is-active .brand-card-curated,.page-view.is-active .about-intro,.page-view.is-active .about-value,.page-view.is-active .contact-form');
 if(gentleMotionQuery.matches||!('IntersectionObserver' in window)){
  elements.forEach(element=>element.classList.add('motion-reveal','motion-visible'));
  return;
 }
 if(!gentleMotionObserver)gentleMotionObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
  if(entry.isIntersecting){
   if(entry.target.matches('.home-product-card')){
    const card=entry.target;
    const revealDelay=Number(card.dataset.revealDelay)||0;
    const clearRevealDelay=event=>{
     if(event.target!==card||(event.type==='transitionend'&&event.propertyName!=='opacity'))return;
     card.style.removeProperty('transition-delay');
     card.removeEventListener('transitionend',clearRevealDelay);
     card.removeEventListener('transitioncancel',clearRevealDelay);
    };
    card.addEventListener('transitionend',clearRevealDelay);
    card.addEventListener('transitioncancel',clearRevealDelay);
    card.style.transitionDelay=revealDelay+'ms';
   }
   entry.target.classList.add('motion-visible');
   gentleMotionObserver.unobserve(entry.target);
  }
 }),{threshold:.08,rootMargin:'0px 0px -35px 0px'});
 elements.forEach(element=>{
  if(element.classList.contains('motion-reveal')){
   if(!element.classList.contains('motion-visible'))gentleMotionObserver.observe(element);
   return;
  }
  element.classList.add('motion-reveal');
  gentleMotionObserver.observe(element);
 });
 if(!gentleMotionFailsafeTimer&&activePage?.querySelector('.motion-reveal:not(.motion-visible)')){
  gentleMotionFailsafeTimer=window.setTimeout(()=>{
   document.querySelectorAll('.page-view.is-active .motion-reveal:not(.motion-visible)').forEach(element=>{
    element.classList.add('motion-visible');
    gentleMotionObserver?.unobserve(element);
   });
   gentleMotionFailsafeTimer=null;
  },4500);
 }
}
observeGentleCards();
document.addEventListener('sbs:page-shown',observeGentleCards);

const scrollProgressBar=document.getElementById('scrollProgressBar');
if(scrollProgressBar){
 let scrollProgressFrame=0;
 const updateScrollProgress=()=>{
  scrollProgressFrame=0;
  const root=document.documentElement;
  const scrollableHeight=root.scrollHeight-root.clientHeight;
  const progress=scrollableHeight>0?Math.max(0,Math.min(1,root.scrollTop/scrollableHeight)):0;
  scrollProgressBar.style.transform='scaleX('+progress+')';
 };
 const scheduleScrollProgress=()=>{
  if(scrollProgressFrame)return;
  scrollProgressFrame=requestAnimationFrame(updateScrollProgress);
 };
 window.addEventListener('scroll',scheduleScrollProgress,{passive:true});
 window.addEventListener('resize',scheduleScrollProgress);
 window.addEventListener('load',scheduleScrollProgress);
 document.addEventListener('sbs:page-shown',scheduleScrollProgress);
 scheduleScrollProgress();
}

const sbsCart = [];
const sbsWishlist = new Set();
let sbsPage = 1;
const sbsPageSize = 8;
let wishlistHighlightTimer = null;
let sbsCategory = '';
let sbsBrandFilter = '';
let sbsCollectionFilter = '';
let sbsConcernFilter = '';
let sbsSkinFilter = '';
let activeSkinRoutine='all';
const skinRoutineRecommendations={
 all:{
  eyebrow:'A THOUGHTFUL PLACE TO START',
  title:'Bắt đầu từ điều làn da cần hôm nay',
  description:'Chọn một nhu cầu để khám phá hoạt chất và sản phẩm theo hướng chăm sóc vừa đủ.',
  ingredients:'HA · Niacinamide · Retinol',
  action:'Khám phá sản phẩm'
 },
 hydration:{
  eyebrow:'HYDRATION & SKIN BARRIER',
  title:'Cấp ẩm & phục hồi',
  description:'Ưu tiên những bước dưỡng ẩm dễ duy trì, hỗ trợ làn da mềm mại và hàng rào bảo vệ.',
  ingredients:'HA · Panthenol · Saccharide Hydrolysate',
  action:'Xem sản phẩm cấp ẩm'
 },
 antiaging:{
  eyebrow:'A GENTLE AGE-CARE ROUTINE',
  title:'Chăm sóc da lão hóa',
  description:'Tìm hiểu Retinol hoặc Vitamin A theo hướng dẫn của sản phẩm; bắt đầu từ từ và dùng chống nắng ban ngày.',
  ingredients:'Retinol · Vitamin A · Niacinamide',
  action:'Xem sản phẩm chăm sóc lão hóa'
 },
 brightening:{
  eyebrow:'EVEN-TONE SKINCARE',
  title:'Sáng da & đều màu',
  description:'Khám phá các công thức hướng đến vẻ ngoài rạng rỡ, đọc kỹ thành phần và hướng dẫn trước khi dùng.',
  ingredients:'Niacinamide · Vitamin C · Alpha Arbutin',
  action:'Xem sản phẩm làm sáng da'
 }
};
const skinRoutineTabs=document.getElementById('routineTabs');
const skinRoutineEyebrow=document.getElementById('routineEyebrow');
const skinRoutineTitle=document.getElementById('routineTitle');
const skinRoutineDescription=document.getElementById('routineDescription');
const skinRoutineIngredients=document.getElementById('routineIngredients');
const skinRoutineAction=document.getElementById('routineExploreLabel');
function renderSkinRoutine(){
 const recommendation=skinRoutineRecommendations[activeSkinRoutine];
 if(!recommendation)return;
 animateContentUpdate(document.getElementById('routineRecommendation'));
 skinRoutineTabs?.querySelectorAll('[data-routine-filter]').forEach(button=>{
  const active=button.dataset.routineFilter===activeSkinRoutine;
  button.classList.toggle('is-active',active);
  button.setAttribute('aria-pressed',String(active));
 });
 if(skinRoutineEyebrow)skinRoutineEyebrow.textContent=recommendation.eyebrow;
 if(skinRoutineTitle)skinRoutineTitle.textContent=recommendation.title;
 if(skinRoutineDescription)skinRoutineDescription.textContent=recommendation.description;
 if(skinRoutineIngredients)skinRoutineIngredients.textContent=recommendation.ingredients;
 if(skinRoutineAction)skinRoutineAction.textContent=recommendation.action;
}
renderSkinRoutine();
const skinConcernKeywords={
 hydration:['hyaluronic','panthenol','saccharide','ceramide','cấp ẩm','dưỡng ẩm','phục hồi'],
 antiaging:['retinol','vitamin a','lão hóa','nếp nhăn'],
 brightening:['niacinamide','vitamin c','glutathione','alpha arbutin','sáng da','đều màu']
};
const skinConcernLabels={hydration:'Cấp ẩm & Phục hồi',antiaging:'Chống lão hóa',brightening:'Sáng da & Đều màu'};
const sbsCollectionCategories={age:['chống lão hóa'],hydrate:['dưỡng ẩm','phục hồi'],exfoliate:['tẩy tế bào chết'],daily:['làm sạch','tẩy trang','dưỡng thể']};
const sbsGrid = document.getElementById('productGrid');
const sbsSearch = document.getElementById('productSearch');
const sbsCategorySelect = document.getElementById('productCategorySelect');
const sbsConcernSelect = document.getElementById('productConcernSelect');
const sbsSkinSelect = document.getElementById('productSkinSelect');
const sbsSort = document.getElementById('productSort');
const sbsResultCount = document.getElementById('productResultCount');
const productDataStatus = document.getElementById('productDataStatus');

function sbsMoney(value){return value == null ? 'Giá đang cập nhật' : new Intl.NumberFormat('vi-VN').format(value)+'₫';}
function normalizeCategoryText(value=''){
 return String(value==null?'':value).replace(/&amp;(?:amp;)*/gi,'&').replace(/\s*&\s*/g,' & ').replace(/\s+/g,' ').trim();
}
function normalizeBrandName(value=''){
 return String(value==null?'':value).trim().replace(/\s+/g,' ').toLocaleLowerCase('vi');
}
function canonicalBrandName(value=''){
 const brand=normalizeBrandName(value);
 if(/^cỏ mềm(?:\s*home\s*lab)?$/.test(brand))return 'cỏ mềm home lab';
 if(/^dr\s*\.?\s*ceutics$/.test(brand))return 'dr.ceutics';
 return brand;
}
function canonicalBrandLabel(value=''){
 const brand=canonicalBrandName(value);
 if(brand==='cỏ mềm home lab')return 'Cỏ Mềm Home Lab';
 if(brand==='cocoon')return 'Cocoon';
 if(brand==='dr.ceutics')return 'Dr.Ceutics';
 return String(value==null?'':value).trim().replace(/\s+/g,' ');
}
function productBrandMatches(productBrand,selectedBrand){
 return canonicalBrandName(productBrand)===canonicalBrandName(selectedBrand);
}
function inferProductBrand(name,description,brand){
 const current=normalizeBrandName(brand);
 if(current&&current!=='skin by sara')return canonicalBrandLabel(brand);
 const text=normalizeBrandName([name,description].join(' '));
 if(text.includes('cỏ mềm')||['tẩy da chết cho mọi loại da','nước tẩy trang cho da dầu mụn','sữa dưỡng thể sâm 1700','kem dưỡng da tay hương trà đào'].some(term=>text.includes(term)))return 'Cỏ Mềm Home Lab';
 if(text.includes('cocoon')||['thạch hoa hồng dưỡng ẩm','dak lak coffee face polish','nước tẩy trang hoa hồng 500ml','nước tẩy trang sen hậu giang','gentle olive makeup removing milk','bơ dưỡng thể cà phê đắk lắk'].some(term=>text.includes(term)))return 'Cocoon';
 if(/dr\s*\.?\s*ceutics/i.test(text)||['retinol','vitamin a cream','basic ha hydration','hyaluronic acid + nmfs aqua-shining serum','basic panthenol','basic bha','alcoholic bha','niacinamide 10% + α-arbutin 2% body lotion'].some(term=>text.includes(term)))return 'Dr.Ceutics';
 return canonicalBrandLabel(brand||'SKIN BY SARA');
}
const sampleProductImage='data:image/svg+xml;charset=UTF-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><rect width="640" height="640" fill="#fff3f6"/><circle cx="320" cy="275" r="155" fill="#f3dfe6"/><path d="M265 165h110v275H265z" rx="18" fill="#fffafb" stroke="#bd8297" stroke-width="5"/><path d="M287 130h66v42h-66z" fill="#bd8297"/><text x="320" y="490" text-anchor="middle" fill="#765563" font-family="sans-serif" font-size="24" letter-spacing="3">SKIN BY SARA</text></svg>');
const FALLBACK_PRODUCTS=[
 {id:'sample-retinol-05',name:'Retinol 0.5% + Niacinamide 5% + Apple C.E',brand:'Dr.Ceutics',cat:'Chống lão hóa',price:650000,description:'Công thức kết hợp retinol, niacinamide và chiết xuất táo, hướng đến hỗ trợ cải thiện nếp nhăn và bề mặt da.'},
 {id:'sample-retinol-1',name:'Retinol 1% + Niacinamide 10% + Apple C.E',brand:'Dr.Ceutics',cat:'Chống lão hóa',price:880000,description:'Sản phẩm retinol nồng độ 1% kết hợp niacinamide 10% và Apple C.E; cần chống nắng và theo dõi phản ứng da.'},
 {id:'sample-vitamin-a',name:'Vitamin A Cream 200.000 IU',brand:'Dr.Ceutics',cat:'Chống lão hóa',price:250000,description:'Kem dưỡng vitamin A được giới thiệu với công dụng hỗ trợ chăm sóc da có dấu hiệu lão hóa.'},
 {id:'sample-basic-vitamin-a',name:'Basic Vitamin A Cream 150.000 IU',brand:'Dr.Ceutics',cat:'Chống lão hóa',price:210000,description:'Kem vitamin A phiên bản cơ bản, hướng đến chăm sóc bề mặt da và dấu hiệu lão hóa.'},
 {id:'sample-basic-ha',name:'Basic HA Hydration',brand:'Dr.Ceutics',cat:'Dưỡng ẩm & phục hồi',price:140000,description:'Sản phẩm dưỡng ẩm cơ bản với HA, hỗ trợ duy trì cảm giác mềm mại cho da.'},
 {id:'sample-panthenol',name:'Basic Panthenol 5% + Saccharide Hydrolysate 2% Restoring Serum',brand:'Dr.Ceutics',cat:'Dưỡng ẩm & phục hồi',price:175000,description:'Serum phục hồi với Panthenol và Saccharide Hydrolysate, hỗ trợ cấp ẩm và chăm sóc hàng rào bảo vệ da.'},
 {id:'sample-rose-gel',name:'Thạch hoa hồng dưỡng ẩm',brand:'Cocoon',cat:'Dưỡng ẩm & phục hồi',price:102000,description:'Kết cấu dạng thạch kết hợp nước hoa hồng, Pentavitin, axit amin và HA.'},
 {id:'sample-bha',name:'Basic BHA 2% In Alcohol',brand:'Dr.Ceutics',cat:'Tẩy tế bào chết',price:120000,description:'Sản phẩm tẩy tế bào chết hóa học chứa BHA 2%; điều chỉnh tần suất theo tình trạng da.'}
].map(product=>({
 id:product.id,name:escapeHtml(product.name),brand:escapeHtml(product.brand),cat:escapeHtml(normalizeCategoryText(product.cat)),price:product.price,
 priceText:sbsMoney(product.price),volume:'',tag:escapeHtml(normalizeCategoryText(product.cat)),skin:'',active:escapeHtml(product.description),
 desc:escapeHtml(product.description),img:sampleProductImage,stock:0
}));
function readProductCache(){
 try{
  const cached=JSON.parse(localStorage.getItem('sbs-products-v1')||'null');
  if(Array.isArray(cached)&&cached.length&&cached.every(product=>product&&product.id!=null&&typeof product.name==='string'))return cached;
 }catch(error){console.warn('Không đọc được danh mục sản phẩm đã lưu:',error);}
 return null;
}
function writeProductCache(products){
 try{localStorage.setItem('sbs-products-v1',JSON.stringify(products));}
 catch(error){console.warn('Không lưu được danh mục sản phẩm trên thiết bị:',error);}
}
function parseProductDescription(description){
 const text=String(description||'').replace(/\r\n?/g,'\n').trim();
 if(!text)return [];
 const headingPattern=/(^|\n|[ \t]+)(MÔ TẢ SẢN PHẨM|CÔNG DỤNG NỔI BẬT|THÀNH PHẦN(?:[ \t]+NỔI BẬT|[ \t]*\/[ \t]*ĐIỂM NỔI BẬT)?|THÔNG TIN SẢN PHẨM|HƯỚNG DẪN SỬ DỤNG|LƯU Ý)[ \t]*(?::[ \t]*|[ \t]*\r?\n|$)/gim;
 const matches=[...text.matchAll(headingPattern)];
 if(!matches.length)return [{title:'',content:text}];
 const sections=[];
 const firstStart=matches[0].index;
 const intro=text.slice(0,firstStart).trim();
 if(intro)sections.push({title:'MÔ TẢ SẢN PHẨM',content:intro});
 matches.forEach((match,index)=>{
  const contentStart=match.index+match[0].length;
  const contentEnd=index+1<matches.length?matches[index+1].index:text.length;
  sections.push({title:match[2].replace(/\s*\/\s*/g,' / ').toLocaleUpperCase('vi'),content:text.slice(contentStart,contentEnd).trim()});
 });
 return sections.filter(section=>section.content);
}
function renderProductDescription(description){
 return parseProductDescription(description).map(section=>{
  const lines=section.content.split('\n').map(line=>line.trim()).filter(Boolean);
  const content=[];
  let bullets=[];
  const flushBullets=()=>{
   if(bullets.length)content.push('<ul>'+bullets.map(item=>'<li>'+item+'</li>').join('')+'</ul>');
   bullets=[];
  };
  lines.forEach(line=>{
   const bullet=line.match(/^(?:[-*•▪]\s*|\d+[.)]\s*)(.+)$/);
   if(bullet)bullets.push(bullet[1]);
   else{flushBullets();content.push('<p>'+line+'</p>');}
  });
  flushBullets();
  return (section.title?'<h4>'+section.title+'</h4>':'')+content.join('');
 }).join('');
}
function mapSupabaseProducts(rows){
 return rows.map(row=>{
  const description=String(row.description||'');
  const productDescription=description.replace(/(?:^|\n)Brand: .+(?:\n|$)/i,'');
  const listedBrand=description.match(/(?:^|\n)Brand:\s*([^\r\n]+)/i)?.[1]||'';
  const category=escapeHtml(normalizeCategoryText(row.category||'Sản phẩm'));
  return {
   id:escapeHtml(row.id),name:escapeHtml(row.name),brand:escapeHtml(inferProductBrand(row.name,description,listedBrand)),
   cat:category,price:row.price==null?null:Number(row.price),priceText:sbsMoney(row.price),volume:'',tag:category,skin:'',
   active:escapeHtml(productDescription),desc:escapeHtml(productDescription),img:safeImageUrl(row.image_url)||sampleProductImage,stock:row.stock
  };
 });
}
function updateProductGroupCounts(products){
 document.querySelectorAll('[data-brand-count]').forEach(element=>{
  const brand=element.dataset.brandCount;
  const count=products.filter(product=>productBrandMatches(product.brand,brand)).length;
  element.textContent=count+' sản phẩm';
 });
 document.querySelectorAll('[data-collection-count]').forEach(element=>{
  const keywords=sbsCollectionCategories[element.dataset.collectionCount]||[];
  const count=products.filter(product=>keywords.some(keyword=>product.cat.toLocaleLowerCase('vi').includes(keyword))).length;
  element.textContent=count+' sản phẩm';
 });
}
function setProductCatalog(products,source){
 const savedNames=new Set(SBS_PRODUCTS.filter(product=>sbsWishlist.has(String(product.id))).map(product=>product.name.toLocaleLowerCase('vi')));
 SBS_PRODUCTS=products.map(product=>({
  ...product,
  brand:escapeHtml(inferProductBrand(product.name,product.desc||product.active,product.brand)),
  cat:escapeHtml(normalizeCategoryText(product.cat)),
  tag:escapeHtml(normalizeCategoryText(product.tag||product.cat))
 }));
 updateProductGroupCounts(SBS_PRODUCTS);
 sbsWishlist.clear();
 SBS_PRODUCTS.forEach(product=>{if(savedNames.has(product.name.toLocaleLowerCase('vi')))sbsWishlist.add(String(product.id));});
 productDataSource=source;
 if(sbsCategorySelect){
  const categories=[...new Set(SBS_PRODUCTS.map(product=>normalizeCategoryText(product.cat)))].sort((a,b)=>a.localeCompare(b,'vi'));
  sbsCategorySelect.replaceChildren(new Option('Tất cả danh mục',''),...categories.map(category=>new Option(category,category)));
 }
 const heroProduct=SBS_PRODUCTS.find(product=>product.img&&/\b(basic ha|hyaluronic|hydration)\b/i.test(product.name))||SBS_PRODUCTS.find(product=>product.img);
 if(heroProductImage){
  if(heroProduct){
   heroProductImage.src=heroProduct.img;
   heroProductImage.alt=`${heroProduct.name} của ${heroProduct.brand}`;
  }else{
   heroProductImage.removeAttribute('src');
   heroProductImage.alt='Sản phẩm chăm sóc da được tuyển chọn từ SKIN BY SARA';
  }
 }
 if(heroProductCaption)heroProductCaption.textContent=heroProduct?heroProduct.brand:'CHĂM SÓC DA CÓ CHỌN LỌC';
 if(heroProductArt)heroProductArt.setAttribute('aria-label',heroProduct?`Sản phẩm được tuyển chọn: ${heroProduct.name} của ${heroProduct.brand}`:'Sản phẩm chăm sóc da được tuyển chọn từ danh mục SKIN BY SARA');
 document.querySelectorAll('[data-collection-image]').forEach(image=>{
  const keywords=sbsCollectionCategories[image.dataset.collectionImage]||[];
  const product=SBS_PRODUCTS.find(item=>item.img&&keywords.some(keyword=>item.cat.toLocaleLowerCase('vi').includes(keyword)));
  if(product)image.src=product.img;
  else image.removeAttribute('src');
 });
 homeFeaturedIds=SBS_PRODUCTS.slice(0,4).map(product=>String(product.id));
 sbsRenderHomeHighlights();
 sbsRender();
 if(productDataStatus){
  productDataStatus.textContent=source==='live'
   ?`Danh mục đã đồng bộ với Supabase · ${SBS_PRODUCTS.length} sản phẩm.`
   :source==='cache'
    ?'Đang dùng dữ liệu đã lưu trên thiết bị trong khi đồng bộ với Supabase.'
    :'Đang hiển thị danh mục mẫu tạm thời trong khi đồng bộ với Supabase.';
 }
}
async function loadSupabaseProducts(){
 const {data,error}=await supabase.from('products').select('id,name,category,price,stock,image_url,description,created_at').order('created_at',{ascending:false});
 if(error)throw error;
 const products=mapSupabaseProducts(data||[]);
 if(!products.length){
  if(productDataStatus)productDataStatus.textContent='Supabase chưa có sản phẩm; đang dùng danh mục '+(productDataSource==='cache'?'đã lưu.':'mẫu tạm thời.');
  return;
 }
 writeProductCache(products);
 setProductCatalog(products,'live');
}
function sbsMatchesSkinConcern(product,concern){
 const text=[product.name,product.brand,product.cat,product.active,product.tag].join(' ').toLocaleLowerCase('vi');
 return (skinConcernKeywords[concern]||[]).some(keyword=>text.includes(keyword))||(concern==='hydration'&&/\bha\b/i.test(text));
}
const skinTypeKeywords={
 oily:['da dầu','da nhờn'],
 dry:['da khô','khô ráp'],
 combination:['da hỗn hợp'],
 sensitive:['da nhạy cảm','da dễ kích ứng'],
 normal:['da thường']
};
function sbsMatchesSkinType(product,skinType){
 const text=[product.name,product.cat,product.active,product.skin,product.tag].join(' ').toLocaleLowerCase('vi');
 return (skinTypeKeywords[skinType]||[]).some(keyword=>text.includes(keyword));
}
function sbsFiltered(){
 const q=(sbsSearch?.value||'').trim().toLocaleLowerCase('vi');
 const cat=sbsCategory || sbsCategorySelect?.value || '';
 let list=SBS_PRODUCTS.filter(p=>{
  const text=[p.name,p.brand,p.cat,p.active,p.skin,p.tag].join(' ').toLocaleLowerCase('vi');
  const collectionMatch=!sbsCollectionFilter||(sbsCollectionCategories[sbsCollectionFilter]||[]).some(value=>p.cat.toLocaleLowerCase('vi').includes(value));
  const concernMatch=!sbsConcernFilter||sbsMatchesSkinConcern(p,sbsConcernFilter);
  const skinMatch=!sbsSkinFilter||sbsMatchesSkinType(p,sbsSkinFilter);
  return (!q||text.includes(q)) && (!cat||normalizeCategoryText(p.cat)===normalizeCategoryText(cat)) && (!sbsBrandFilter||productBrandMatches(p.brand,sbsBrandFilter)) && collectionMatch && concernMatch && skinMatch;
 });
 const sort=sbsSort?.value||'default';
 if(sort==='price-low') list.sort((a,b)=>(a.price??Infinity)-(b.price??Infinity));
 if(sort==='price-high') list.sort((a,b)=>(b.price??-1)-(a.price??-1));
 if(sort==='name-az') list.sort((a,b)=>a.name.localeCompare(b.name,'vi'));
 if(sort==='name-za') list.sort((a,b)=>b.name.localeCompare(a.name,'vi'));
 return list;
}
function sbsUpdateCounts(){
 document.querySelectorAll('.header-action[data-go="cart"] .action-icon,.header-action[data-go="wishlist"] .action-icon').forEach(el=>{
  const isCart=el.closest('[data-go="cart"]');
  let badge=el.querySelector('.count');
  const count=isCart?sbsCart.reduce((n,p)=>n+p.qty,0):sbsWishlist.size;
  if(!badge){badge=document.createElement('i');badge.className='count';el.appendChild(badge);}
  badge.textContent=count;badge.hidden=!count;
  const previousCount=badge.dataset.count;
  if(previousCount!==undefined&&previousCount!==String(count)){
   badge.classList.remove('is-changing');
   void badge.offsetWidth;
   badge.classList.add('is-changing');
  }
  badge.dataset.count=String(count);
 });
}
function sbsRender(){
 if(!sbsGrid)return;
 const list=sbsFiltered(),pages=Math.max(1,Math.ceil(list.length/sbsPageSize));
 sbsPage=Math.min(sbsPage,pages);
 const shown=list.slice((sbsPage-1)*sbsPageSize,sbsPage*sbsPageSize);
 const purchaseDisabled=productDataSource==='live'?'':' disabled title="Chờ xác nhận dữ liệu sản phẩm từ cửa hàng"';
 animateContentUpdate(sbsGrid);
 sbsResultCount.textContent=`${list.length} sản phẩm${sbsCategory||sbsCategorySelect?.value?' trong danh mục đã chọn':''}${sbsConcernFilter?' · '+skinConcernLabels[sbsConcernFilter]:''}${sbsSkinFilter?' · '+sbsSkinSelect?.selectedOptions[0]?.textContent:''}${sbsBrandFilter?' · '+sbsBrandFilter:''}`;
 sbsGrid.innerHTML=shown.length?shown.map(p=>{
  const badges=sbsProductBadgeMarkup(p);
  return `
 <article class="product-card" data-product-card="${p.id}">
  <div class="product-media">
   <button type="button" class="product-photo" data-product-detail="${p.id}" aria-label="Xem ${p.name}">
    <img src="${p.img}" alt="${p.name}" loading="lazy">
   </button>
   ${badges}
   <button type="button" class="product-heart" data-product-heart="${p.id}" aria-label="${sbsWishlist.has(String(p.id))?'Bỏ yêu thích ':'Thêm vào yêu thích '}${p.name}" aria-pressed="${sbsWishlist.has(String(p.id))}">${sbsWishlist.has(String(p.id))?'♥':'♡'}</button>
   <button type="button" class="product-quick-view" data-product-detail="${p.id}" aria-label="Xem nhanh ${p.name}">Xem nhanh <span aria-hidden="true">↗</span></button>
  </div>
  <div class="product-info">
   <span class="product-brand">${p.brand}</span>
   <h3 class="product-title"><button type="button" class="product-title-link" data-product-detail="${p.id}">${p.name}</button></h3>
   <div class="product-price-row">${sbsProductPriceMarkup(p,'product-price')}</div>
   <div class="product-card-actions"><button type="button" class="product-add" data-product-add="${p.id}"${purchaseDisabled}>Thêm vào giỏ</button></div>
  </div>
 </article>`;
 }).join(''):`<div class="product-empty"><h3>${SBS_PRODUCTS.length?'Chưa tìm thấy sản phẩm phù hợp':'Chưa có dữ liệu sản phẩm'}</h3><p>${SBS_PRODUCTS.length?'Thử từ khóa khác hoặc chọn lại danh mục.':'Chạy seed.sql trong Supabase để thêm sản phẩm mẫu.'}</p>${SBS_PRODUCTS.length?'<button type="button" class="btn btn-outline" id="sbsClearFilters">Xóa bộ lọc</button>':''}</div>`;
 document.getElementById('productPageLabel').textContent=`${sbsPage} / ${pages}`;
 document.getElementById('productPrev').disabled=sbsPage<=1;
 document.getElementById('productNext').disabled=sbsPage>=pages;
 sbsUpdateCounts();
 observeGentleCards();
}
function sbsOpenDetail(id){
 const p=SBS_PRODUCTS.find(x=>String(x.id)===String(id)); if(!p)return;
 const purchaseDisabled=productDataSource==='live'?'':' disabled title="Chờ xác nhận dữ liệu sản phẩm từ cửa hàng"';
 const descriptionMarkup=renderProductDescription(p.desc);
 $('.modal').classList.remove('blog-article-modal','checkout-modal');
 modalTitle.textContent='Thông tin sản phẩm';modalBackdrop.classList.add('product-modal-open');
 modalContent.innerHTML=`<div class="product-detail"><div class="detail-visual"><span class="detail-brand-pill">${p.brand}</span><img src="${p.img}" alt="${p.name}"><span class="detail-visual-caption">SKIN BY SARA · PRODUCT SELECTION</span></div><div class="detail-copy"><p class="eyebrow">${p.cat}</p><h3>${p.name}</h3><div class="detail-price">${p.priceText}</div><p class="detail-volume">${p.volume}</p><div class="detail-description">${descriptionMarkup}</div><div class="detail-facts"><div><span>Thương hiệu</span><strong>${p.brand}</strong></div><div><span>Loại da / nhu cầu</span><strong>${p.skin||'Tham khảo hướng dẫn của nhà sản xuất'}</strong></div><div><span>Danh mục</span><strong>${p.cat}</strong></div></div><div class="detail-actions"><button class="detail-add" type="button" data-product-add="${p.id}"${purchaseDisabled}>Thêm vào giỏ</button><button class="detail-buy-now" type="button" data-buy-now="${p.id}"${purchaseDisabled}>Mua ngay</button><button class="detail-save" type="button" data-product-heart="${p.id}">${sbsWishlist.has(p.id)?'♥ Đã yêu thích':'♡ Lưu yêu thích'}</button></div><p class="detail-disclaimer">Thông tin được trình bày theo danh sách sản phẩm bạn cung cấp. Với sản phẩm có giá hoặc quy cách đang cập nhật, vui lòng liên hệ cửa hàng để xác nhận trước khi đặt.</p></div></div>`;
 showModal();
}
function sbsAddCart(id){
 const p=SBS_PRODUCTS.find(x=>x.id===id);if(!p)return;
 const found=sbsCart.find(x=>x.id===id);if(found)found.qty++;else sbsCart.push({...p,qty:1});
 sbsUpdateCounts();
 sbsCartToast.classList.remove('is-visible');
 sbsCartToast.textContent='Đã thêm '+p.name+' vào giỏ hàng';
 void sbsCartToast.offsetWidth;
 sbsCartToast.classList.add('is-visible');
 window.clearTimeout(sbsCartToastTimer);
 sbsCartToastTimer=window.setTimeout(()=>sbsCartToast.classList.remove('is-visible'),2600);
}
function sbsToggleWish(id){
 if(sbsWishlist.has(id))sbsWishlist.delete(id);else sbsWishlist.add(id);
 sbsRender();
 document.querySelectorAll('[data-product-heart]').forEach(button=>{
  const saved=sbsWishlist.has(String(button.dataset.productHeart));
  button.setAttribute('aria-pressed',String(saved));
  button.textContent=saved?'♥':'♡';
  button.setAttribute('aria-label',(saved?'Bỏ yêu thích ':'Thêm vào yêu thích ')+(SBS_PRODUCTS.find(product=>String(product.id)===String(button.dataset.productHeart))?.name||'sản phẩm'));
 });
}
const SBS_WELCOME_CODE='CHAO30';
let sbsAppliedPromoCode='',sbsPromoInputValue='',sbsPromoValidated=false,sbsPromoExpiresAt=null,sbsPromoMessage='',sbsPromoMessageType='info',sbsPromoRequestId=0;
function sbsItemsSubtotal(items){return items.reduce((sum,item)=>sum+Number(item.price||0)*Number(item.qty||0),0);}
function sbsItemsHaveUnknownPrice(items){return items.some(item=>item.price==null||!Number.isFinite(Number(item.price)));}
function sbsPromoMarkup(){
 const expiry=sbsPromoExpiresAt?new Date(sbsPromoExpiresAt).toLocaleString('vi-VN'):'14 ngày kể từ ngày tạo tài khoản';
 const message=sbsPromoMessage||(authUser?'Nhập mã CHAO30 và chọn Áp dụng để kiểm tra điều kiện.':'Đăng nhập để áp dụng mã. Giảm 30%, tối đa 50.000₫ cho đơn từ 200.000₫.');
 return '<div class="welcome-promo"><label>Mã ưu đãi chào mừng<input type="text" data-promo-code maxlength="32" autocomplete="off" placeholder="Nhập mã ưu đãi" value="'+escapeHtml(sbsPromoInputValue||sbsAppliedPromoCode)+'"></label><button type="button" class="btn btn-outline" data-promo-apply>Áp dụng</button><p class="welcome-promo-message'+(sbsPromoMessageType==='error'?' is-error':'')+'" data-promo-message role="status" aria-live="polite">'+escapeHtml(message)+'</p><small>CHAO30 · giảm 30% tối đa 50.000₫ · đơn tối thiểu 200.000₫ · hạn đến '+escapeHtml(expiry)+'. Chỉ áp dụng đơn đầu tiên, 1 lần/tài khoản; không tính phí vận chuyển.</small></div>';
}
function sbsPromoReason(response,subtotal){
 const reasons={
  not_authenticated:'Vui lòng đăng nhập để sử dụng mã ưu đãi.',
  account_not_found:'Không xác minh được tài khoản. Vui lòng đăng nhập lại.',
  expired:'Mã ưu đãi đã hết hạn sau 14 ngày kể từ khi tạo tài khoản.',
  already_used:'Mã ưu đãi chỉ áp dụng cho đơn hàng đầu tiên của tài khoản.'
 };
 let text=reasons[response.reason]||'';
 if(response.reason==='minimum_not_met'||Number(response.amount_missing)>0){
  const missing=Math.max(0,200000-subtotal);
  text=(text?text+' ':'')+'Đơn hàng cần tối thiểu 200.000₫ tiền hàng; còn thiếu '+sbsMoney(missing)+'.';
 }
 return text||'Mã ưu đãi chưa đủ điều kiện áp dụng.';
}
function sbsUpdatePromoTotals(subtotal,unknown){
 const discount=sbsPromoValidated&&sbsAppliedPromoCode&&subtotal>=200000?Math.min(Math.round(subtotal*.30),50000):0;
 const shippingFee=subtotal>=500000?0:30000,total=Math.max(0,subtotal-discount)+shippingFee;
 const subtotalEl=modalContent.querySelector('[data-promo-subtotal]');
 const discountEl=modalContent.querySelector('[data-promo-discount]');
 const codeEl=modalContent.querySelector('[data-promo-code-label]');
 const shippingEl=modalContent.querySelector('[data-promo-shipping]');
 const totalEl=modalContent.querySelector('[data-promo-total]');
 if(subtotalEl)subtotalEl.textContent=unknown?'Cần xác nhận giá':sbsMoney(subtotal);
 if(discountEl)discountEl.textContent=unknown?'—':sbsMoney(discount);
 if(codeEl)codeEl.textContent=discount?' ('+sbsAppliedPromoCode+')':'';
 if(shippingEl)shippingEl.textContent=unknown?'Cần xác nhận':shippingFee===0?'Miễn phí':sbsMoney(shippingFee);
 if(totalEl)totalEl.textContent=unknown?'Cần xác nhận giá':sbsMoney(total);
}
function sbsSetPromoMessage(message,isError=false){
 sbsPromoMessage=message;sbsPromoMessageType=isError?'error':'info';
 const messageEl=modalContent.querySelector('[data-promo-message]');
 if(messageEl){messageEl.textContent=message;messageEl.classList.toggle('is-error',isError);}
}
async function sbsRefreshWelcomeOffer(subtotal){
 const requestId=++sbsPromoRequestId;
 const activeItems=modalContent.querySelector('#checkoutForm')?sbsCheckoutItems:sbsCart;
 if(sbsItemsHaveUnknownPrice(activeItems)){
  sbsPromoValidated=false;sbsAppliedPromoCode='';
  sbsSetPromoMessage('Chưa thể xác minh ưu đãi vì giá một hoặc nhiều sản phẩm cần được xác nhận.',true);
  sbsUpdatePromoTotals(subtotal,true);
  return;
 }
 if(!authUser){
  sbsPromoValidated=false;sbsAppliedPromoCode='';
  const missing=Math.max(0,200000-subtotal);
  sbsSetPromoMessage('Vui lòng đăng nhập để sử dụng mã.'+(missing?' Đơn từ 200.000₫ tiền hàng; còn thiếu '+sbsMoney(missing)+'.':''));
  sbsUpdatePromoTotals(subtotal,false);
  return;
 }
 try{
  const {data,error}=await supabase.rpc('sbs_welcome_offer_status',{p_subtotal:subtotal});
  if(error)throw error;
  if(requestId!==sbsPromoRequestId)return;
  sbsPromoExpiresAt=data.expires_at||null;
  if(data.eligible){
   sbsPromoValidated=Boolean(sbsAppliedPromoCode);
   sbsSetPromoMessage(sbsAppliedPromoCode?'Mã '+sbsAppliedPromoCode+' đã được áp dụng. Giảm '+sbsMoney(data.discount_amount)+'.':'Mã CHAO30 đủ điều kiện. Nhập mã và chọn Áp dụng để dùng ưu đãi.');
  }else{
   sbsPromoValidated=false;sbsAppliedPromoCode='';
   sbsSetPromoMessage(sbsPromoReason(data,subtotal),data.reason!=='minimum_not_met');
  }
  sbsUpdatePromoTotals(subtotal,false);
  const expiryEl=modalContent.querySelector('.welcome-promo small');
  if(expiryEl)expiryEl.textContent='CHAO30 · giảm 30% tối đa 50.000₫ · đơn tối thiểu 200.000₫ · hạn đến '+(sbsPromoExpiresAt?new Date(sbsPromoExpiresAt).toLocaleString('vi-VN'):'14 ngày kể từ ngày tạo tài khoản')+'. Chỉ áp dụng đơn đầu tiên, 1 lần/tài khoản; không tính phí vận chuyển.';
 }catch(error){
  if(requestId!==sbsPromoRequestId)return;
  console.error('Không kiểm tra được ưu đãi chào mừng:',error);
  sbsPromoValidated=false;sbsAppliedPromoCode='';
  sbsSetPromoMessage('Không thể xác minh ưu đãi lúc này. Vui lòng thử lại sau.',true);
  sbsUpdatePromoTotals(subtotal,false);
 }
}
async function sbsApplyWelcomeOffer(){
 const requestId=++sbsPromoRequestId;
 const input=modalContent.querySelector('[data-promo-code]');
 const entered=String(input?.value||'').trim().toUpperCase();
 const items=modalContent.querySelector('#checkoutForm')?sbsCheckoutItems:sbsCart;
 const subtotal=sbsItemsSubtotal(items),unknown=sbsItemsHaveUnknownPrice(items);
 sbsPromoInputValue=entered;
 if(!entered){sbsAppliedPromoCode='';sbsPromoValidated=false;sbsSetPromoMessage('Nhập mã ưu đãi CHAO30 để kiểm tra.');sbsUpdatePromoTotals(subtotal,unknown);return;}
 if(entered!==SBS_WELCOME_CODE){sbsAppliedPromoCode='';sbsPromoValidated=false;sbsSetPromoMessage('Mã ưu đãi không hợp lệ. Vui lòng kiểm tra lại mã CHAO30.',true);sbsUpdatePromoTotals(subtotal,unknown);return;}
 if(unknown){sbsAppliedPromoCode='';sbsPromoValidated=false;sbsSetPromoMessage('Chưa thể áp dụng ưu đãi vì giá một hoặc nhiều sản phẩm cần được xác nhận.',true);sbsUpdatePromoTotals(subtotal,true);return;}
 if(!authUser){
  sbsAppliedPromoCode='';sbsPromoValidated=false;
  const missing=Math.max(0,200000-subtotal);
  sbsSetPromoMessage('Vui lòng đăng nhập để sử dụng mã.'+(missing?' Đơn từ 200.000₫ tiền hàng; còn thiếu '+sbsMoney(missing)+'.':''));
  sbsUpdatePromoTotals(subtotal,false);return;
 }
 const button=modalContent.querySelector('[data-promo-apply]');
 if(button)button.disabled=true;
 try{
  const {data,error}=await supabase.rpc('sbs_welcome_offer_status',{p_subtotal:subtotal});
  if(error)throw error;
  if(requestId!==sbsPromoRequestId)return;
  sbsPromoExpiresAt=data.expires_at||null;
  if(!data.eligible){
   sbsAppliedPromoCode='';sbsPromoValidated=false;
   sbsSetPromoMessage(sbsPromoReason(data,subtotal),data.reason!=='minimum_not_met');
  }else{
   sbsAppliedPromoCode=SBS_WELCOME_CODE;sbsPromoValidated=true;
   sbsSetPromoMessage('Mã CHAO30 đã áp dụng: giảm '+sbsMoney(data.discount_amount)+'.');
  }
  sbsUpdatePromoTotals(subtotal,false);
  const expiryEl=modalContent.querySelector('.welcome-promo small');
  if(expiryEl)expiryEl.textContent='CHAO30 · giảm 30% tối đa 50.000₫ · đơn tối thiểu 200.000₫ · hạn đến '+(sbsPromoExpiresAt?new Date(sbsPromoExpiresAt).toLocaleString('vi-VN'):'14 ngày kể từ ngày tạo tài khoản')+'. Chỉ áp dụng đơn đầu tiên, 1 lần/tài khoản; không tính phí vận chuyển.';
 }catch(error){
  if(requestId!==sbsPromoRequestId)return;
  console.error('Không kiểm tra được ưu đãi chào mừng:',error);
  sbsAppliedPromoCode='';sbsPromoValidated=false;
  sbsSetPromoMessage('Không thể xác minh ưu đãi: '+(error.message||'vui lòng thử lại sau.'),true);
  sbsUpdatePromoTotals(subtotal,false);
 }finally{if(button)button.disabled=false;}
}
function sbsShowCart(){
 showModal();
 modalBackdrop.classList.remove('product-modal-open');$('.modal').classList.remove('blog-article-modal','checkout-modal');modalTitle.textContent='Giỏ hàng';
 if(!sbsCart.length){modalContent.innerHTML='<div class="modal-empty"><span>♡</span><p>Giỏ hàng của bạn hiện đang trống.</p><button type="button" class="btn btn-outline" data-navigate-products>Tiếp tục khám phá</button></div>';return;}
 const subtotal=sbsItemsSubtotal(sbsCart),unknown=sbsItemsHaveUnknownPrice(sbsCart),shippingFee=subtotal>=500000?0:30000;
 const lines=sbsCart.map(p=>'<div class="cart-line"><img src="'+p.img+'" alt=""><div><strong>'+p.name+'</strong><small>'+p.priceText+' · SL: '+p.qty+'</small></div><button type="button" data-cart-remove="'+p.id+'">Xóa</button></div>').join('');
 modalContent.innerHTML='<div>'+lines+'</div>'+sbsPromoMarkup()+'<div class="checkout-total-lines"><div class="checkout-total-row"><span>Tạm tính tiền hàng</span><strong data-promo-subtotal>'+(unknown?'Cần xác nhận giá':sbsMoney(subtotal))+'</strong></div><div class="checkout-total-row"><span>Giảm giá ưu đãi<span data-promo-code-label></span></span><strong data-promo-discount>0₫</strong></div><div class="checkout-total-row"><span>Phí vận chuyển</span><strong data-promo-shipping>'+(unknown?'Cần xác nhận':shippingFee===0?'Miễn phí':sbsMoney(shippingFee))+'</strong></div><div class="checkout-grand-total"><span>Tổng thanh toán</span><strong data-promo-total>'+(unknown?'Cần xác nhận giá':sbsMoney(subtotal+shippingFee))+'</strong></div></div><p class="muted">Giỏ hàng lưu tạm trong phiên trình duyệt.</p><button type="button" class="checkout-primary" data-checkout-start>Tiến hành đặt hàng →</button>';
 sbsRefreshWelcomeOffer(subtotal);
}
let sbsCheckoutItems=[],sbsCheckoutFromCart=false;
const SBS_VIETQR_ACCOUNT='101877201352';
const SBS_VIETQR_ACCOUNT_NAME='NGUYEN THI HOAI THUONG';
function sbsVietQrUrl(amount,info){
 return 'https://img.vietqr.io/image/ICB-'+SBS_VIETQR_ACCOUNT+'-compact2.png?amount='+amount+'&addInfo='+encodeURIComponent(info)+'&accountName='+encodeURIComponent(SBS_VIETQR_ACCOUNT_NAME);
}
function sbsOpenCheckout(items,fromCart){
 if(productDataSource!=='live'||!items.length)return;
 $('.modal').classList.add('checkout-modal');
 sbsCheckoutFromCart=Boolean(fromCart);sbsCheckoutItems=items.map(p=>Object.assign({},p));
 const subtotal=sbsItemsSubtotal(items),unknown=sbsItemsHaveUnknownPrice(items);
 const shippingFee=subtotal>=500000?0:30000,total=subtotal+shippingFee;
 const summary=items.map(p=>'<div class="checkout-item"><img src="'+p.img+'" alt=""><div><strong>'+p.name+'</strong><small>'+p.priceText+' · SL: '+p.qty+'</small></div></div>').join('');
 modalTitle.textContent='Thông tin đặt hàng';
 modalContent.innerHTML='<div class="checkout-layout"><div class="checkout-summary"><p class="eyebrow">ĐƠN HÀNG CỦA BẠN</p>'+summary+sbsPromoMarkup()+'<div class="checkout-total-lines"><div class="checkout-total-row"><span>Tạm tính tiền hàng</span><strong data-promo-subtotal>'+(unknown?'Cần xác nhận':sbsMoney(subtotal))+'</strong></div><div class="checkout-total-row"><span>Giảm giá ưu đãi<span data-promo-code-label></span></span><strong data-promo-discount>0₫</strong></div><div class="checkout-total-row"><span>Phí vận chuyển</span><strong data-promo-shipping>'+(unknown?'Cần xác nhận':shippingFee===0?'Miễn phí':sbsMoney(shippingFee))+'</strong></div><div class="checkout-grand-total"><span>Tổng thanh toán</span><strong data-promo-total>'+(unknown?'Cần xác nhận':sbsMoney(total))+'</strong></div></div><p class="checkout-payment-summary">Đơn từ 500.000₫ miễn phí giao hàng; đơn thấp hơn tạm tính 30.000₫. Giá và tồn kho sẽ được kiểm tra lại khi xác nhận đơn.</p></div><form id="checkoutForm" class="checkout-form"><label>Họ và tên<input name="customerName" autocomplete="name" value="'+escapeHtml(currentProfile?.full_name||'')+'" required minlength="2" maxlength="100" placeholder="Tên người nhận"></label><label>Số điện thoại<input name="phone" type="tel" inputmode="tel" autocomplete="tel" value="'+escapeHtml(currentProfile?.phone||'')+'" required pattern="[0-9+(). -]{9,18}" placeholder="09xx xxx xxx"></label><label>Địa chỉ nhận hàng<textarea name="address" autocomplete="street-address" rows="2" required minlength="5" maxlength="300" placeholder="Số nhà, đường, phường/xã, tỉnh/thành">'+escapeHtml(currentProfile?.address||'')+'</textarea></label><fieldset><legend>Phương thức thanh toán</legend><label class="checkout-radio"><input type="radio" name="payment" value="cod" checked><span>Thanh toán khi nhận hàng</span></label><label class="checkout-radio"><input type="radio" name="payment" value="transfer"><span>Chuyển khoản</span></label><small class="checkout-payment-hint" data-payment-hint>Thanh toán cho đơn vị giao hàng khi nhận đơn.</small></fieldset><p class="checkout-demo-note" data-order-message role="status" aria-live="polite"></p><button class="checkout-primary" type="submit" data-checkout-submit'+(unknown?' disabled':'')+'>Xác nhận đặt hàng →</button></form></div>';
 showModal();
 sbsRefreshWelcomeOffer(subtotal);
 const paymentHint=modalContent.querySelector('[data-payment-hint]');
 modalContent.querySelector('[name="payment"][value="transfer"]').nextElementSibling.textContent='Chuyển khoản ngân hàng / QR (VietinBank)';
 const walletHint=document.createElement('small');walletHint.className='checkout-payment-hint';walletHint.textContent='Ví điện tử chưa tích hợp cổng xác nhận tự động.';paymentHint.after(walletHint);
 modalContent.querySelectorAll('[name="payment"]').forEach(input=>input.addEventListener('change',()=>{
  paymentHint.textContent=input.value==='transfer'?'Thanh toán bằng VietQR. Mã QR chính thức và nội dung chuyển khoản sẽ hiển thị sau khi đơn hàng được tạo. Ví điện tử chưa tích hợp xác nhận tự động.':'Thanh toán cho đơn vị giao hàng khi nhận đơn.';
 }));
}
async function sbsShowCheckoutConfirmation(form){
 const submitButton=form.querySelector('[type="submit"]');
 if(submitButton.disabled)return;
 const data=new FormData(form),name=String(data.get('customerName')||'').trim(),phone=String(data.get('phone')||'').trim(),address=String(data.get('address')||'').trim(),payment=String(data.get('payment')||'cod');
 const user=authUser;
 if(!user){openModal('login');return;}
 if(!name||!/^[0-9+(). -]{9,18}$/.test(phone)||phone.replace(/\D/g,'').length<9||address.length<5||sbsCheckoutItems.some(item=>item.id==null||!Number.isInteger(Number(item.qty))||Number(item.qty)<1)){
  form.querySelector('[data-order-message]').textContent='Kiểm tra lại họ tên, số điện thoại, địa chỉ và số lượng sản phẩm.';return;
 }
 if(productDataSource!=='live'){form.querySelector('[data-order-message]').textContent='Chưa thể xác nhận đơn khi danh mục cửa hàng chưa được đồng bộ.';return;}
 submitButton.disabled=true;
 submitButton.textContent='Đang xử lý…';
 try{
  const items=sbsCheckoutItems.map(item=>({product_id:String(item.id),quantity:Number(item.qty)}));
  const {data:result,error}=await supabase.rpc('sbs_create_order',{p_customer_name:name,p_customer_phone:phone,p_shipping_address:address,p_payment_method:payment,p_items:items,p_discount_code:sbsPromoValidated?sbsAppliedPromoCode:null});
  if(error)throw error;
  const order=Array.isArray(result)?result[0]:result;
  if(!order||order.order_id==null)throw new Error('Hệ thống chưa trả về mã đơn hàng.');
  const profileResult=await supabase.from('profiles').upsert({id:user.id,full_name:name,phone,address},{onConflict:'id'});
  if(profileResult.error)console.error('Đơn đã tạo nhưng chưa cập nhật được hồ sơ khách hàng:',profileResult.error.message);
  modalTitle.textContent='Đặt hàng thành công';
  const subtotal=Number(order.subtotal),shippingFee=Number(order.shipping_fee),total=Number(order.total_amount);
  const transferInfo=sbsTransferDescription(order.order_id),transferTotalIsValid=Number.isSafeInteger(total)&&total>=0;
  const transferQrUrl=transferTotalIsValid?sbsVietQrUrl(total,transferInfo):'';
  const transferFileName='vietqr-SBS-DH'+String(order.order_id).replace(/[^a-zA-Z0-9_-]/g,'')+'.png';
  const transferMarkup=payment==='transfer'?`
   <section class="vietqr-payment" aria-labelledby="vietqrTitle">
    <h3 id="vietqrTitle">Thanh toán chuyển khoản</h3>
    <div class="vietqr-image-wrap">
     ${transferTotalIsValid?'<img class="vietqr-image" data-vietqr-image src="'+escapeHtml(transferQrUrl)+'" alt="Mã QR VietinBank cho đơn '+escapeHtml(order.order_id)+'" hidden>':''}
     <p class="vietqr-image-status" data-vietqr-image-status role="status">${transferTotalIsValid?'Đang tải mã QR...':'Không nhận được tổng tiền hợp lệ. Vui lòng liên hệ cửa hàng trước khi chuyển khoản.'}</p>
    </div>
    <div class="vietqr-details">
     <p><span>Ngân hàng</span><strong>VietinBank</strong></p>
     <p><span>Số tài khoản</span><strong>${SBS_VIETQR_ACCOUNT}</strong><button type="button" data-copy-value="${SBS_VIETQR_ACCOUNT}">Sao chép STK</button></p>
     <p><span>Chủ tài khoản</span><strong>${SBS_VIETQR_ACCOUNT_NAME}</strong></p>
     <p><span>Số tiền</span><strong>${transferTotalIsValid?sbsMoney(total):'Chưa xác định'}</strong><button type="button" data-copy-value="${transferTotalIsValid?total:''}"${transferTotalIsValid?'':' disabled'}>Sao chép số tiền</button></p>
     <p><span>Nội dung chuyển khoản</span><strong>${escapeHtml(transferInfo)}</strong><button type="button" data-copy-value="${escapeHtml(transferInfo)}">Sao chép nội dung</button></p>
    </div>
    ${transferTotalIsValid?'<button type="button" class="vietqr-download" data-download-vietqr data-vietqr-url="'+escapeHtml(transferQrUrl)+'" data-file-name="'+escapeHtml(transferFileName)+'">Tải ảnh QR</button><a class="vietqr-open" href="'+escapeHtml(transferQrUrl)+'" target="_blank" rel="noopener noreferrer">Mở ảnh QR nếu tải không được</a>':''}
    <p class="vietqr-payment-note">Đơn hàng chỉ được xác nhận đã thanh toán sau khi cửa hàng đối chiếu giao dịch ngân hàng.</p>
    <p class="vietqr-feedback" data-payment-feedback role="status" aria-live="polite"></p>
    <button type="button" class="checkout-primary" data-transfer-confirm${transferTotalIsValid?'':' disabled'}>Tôi đã chuyển khoản</button>
   </section>`:'';
  const paymentText=payment==='transfer'?'Chuyển khoản ngân hàng (VietQR)':'Thanh toán khi nhận hàng';
  const discountAmount=Number(order.discount_amount||0),discountCode=order.discount_code||'';
  modalContent.innerHTML='<div class="checkout-success"><span class="checkout-success-icon">✓</span><p class="eyebrow">ĐƠN HÀNG ĐÃ ĐƯỢC GHI NHẬN</p><h3 id="checkoutThanks"></h3><p>Mã đơn: <strong>'+escapeHtml(order.order_id)+'</strong></p><div class="checkout-total-lines"><div class="checkout-total-row"><span>Tạm tính tiền hàng</span><strong>'+sbsMoney(subtotal)+'</strong></div><div class="checkout-total-row"><span>Giảm giá ưu đãi'+(discountCode?' ('+escapeHtml(discountCode)+')':'')+'</span><strong>'+(discountAmount?'−'+sbsMoney(discountAmount):sbsMoney(0))+'</strong></div><div class="checkout-total-row"><span>Phí vận chuyển</span><strong>'+(shippingFee===0?'Miễn phí':sbsMoney(shippingFee))+'</strong></div><div class="checkout-grand-total"><span>Tổng thanh toán</span><strong>'+sbsMoney(total)+'</strong></div><p>Phương thức thanh toán: '+paymentText+'</p></div>'+transferMarkup+(profileResult.error?'<p class="checkout-payment-summary">Đơn hàng đã được lưu, nhưng thông tin hồ sơ chưa cập nhật được. Vui lòng liên hệ cửa hàng nếu cần chỉnh sửa.</p>':'')+'<button type="button" class="btn btn-outline" data-view="orders">Xem lịch sử đơn hàng</button></div>';
  document.getElementById('checkoutThanks').textContent='Cảm ơn '+name;
  const qrImage=modalContent.querySelector('[data-vietqr-image]');
  if(qrImage){
   const qrStatus=modalContent.querySelector('[data-vietqr-image-status]');
   const slowLoadTimer=window.setTimeout(()=>{if(qrStatus)qrStatus.textContent='Mã QR đang tải lâu. Bạn có thể dùng nút “Tải / mở ảnh QR” bên dưới.';},4000);
   qrImage.addEventListener('load',()=>{window.clearTimeout(slowLoadTimer);qrImage.hidden=false;qrStatus.hidden=true;});
   qrImage.addEventListener('error',()=>{window.clearTimeout(slowLoadTimer);qrStatus.textContent='Không tải được ảnh QR. Hãy dùng nút “Tải / mở ảnh QR” hoặc sao chép thông tin chuyển khoản.';});
  }
  if(sbsCheckoutFromCart)sbsCart.splice(0,sbsCart.length);
  sbsAppliedPromoCode='';sbsPromoValidated=false;sbsPromoInputValue='';
  sbsUpdateCounts();
 }catch(error){
  console.error(error);
  form.querySelector('[data-order-message]').textContent=error.message||'Không thể xác nhận đơn hàng. Vui lòng thử lại hoặc liên hệ cửa hàng.';
  submitButton.disabled=false;submitButton.textContent='Xác nhận đặt hàng →';
 }
}
document.addEventListener('click',e=>{const apply=e.target.closest('[data-promo-apply]');if(apply){sbsApplyWelcomeOffer();return;}const buy=e.target.closest('[data-buy-now]');if(buy){const p=SBS_PRODUCTS.find(x=>x.id===buy.dataset.buyNow);if(p)sbsOpenCheckout([{...p,qty:1}]);return;}const checkout=e.target.closest('[data-checkout-start]');if(checkout&&sbsCart.length)sbsOpenCheckout(sbsCart,true);});
document.addEventListener('submit',e=>{if(e.target.id==='checkoutForm'){e.preventDefault();if(e.target.reportValidity())sbsShowCheckoutConfirmation(e.target);}});
document.addEventListener('click',async event=>{
 const downloadButton=event.target.closest('[data-download-vietqr]');
 if(downloadButton){
  const feedback=modalContent.querySelector('[data-payment-feedback]');
  try{
   const response=await fetch(downloadButton.dataset.vietqrUrl);
   if(!response.ok)throw new Error('Dịch vụ mã QR không thể tải ảnh lúc này.');
   const imageBlob=await response.blob(),downloadUrl=URL.createObjectURL(imageBlob),downloadLink=document.createElement('a');
   downloadLink.href=downloadUrl;downloadLink.download=downloadButton.dataset.fileName;document.body.appendChild(downloadLink);downloadLink.click();downloadLink.remove();
   window.setTimeout(()=>URL.revokeObjectURL(downloadUrl),1000);
   if(feedback)feedback.textContent='Đã tải ảnh mã QR.';
  }catch(error){if(feedback)feedback.textContent=(error.message||'Không tải được ảnh QR.')+' Bạn có thể chọn “Mở ảnh QR nếu tải không được” để lưu ảnh thủ công.';}
  return;
 }
 const copyButton=event.target.closest('[data-copy-value]');
 if(copyButton){
  const feedback=modalContent.querySelector('[data-payment-feedback]');
  try{
   if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(copyButton.dataset.copyValue);
   else{
    const temporaryInput=document.createElement('textarea');temporaryInput.value=copyButton.dataset.copyValue;temporaryInput.style.position='fixed';temporaryInput.style.opacity='0';document.body.appendChild(temporaryInput);temporaryInput.select();
    let copied=false;try{copied=document.execCommand('copy');}finally{temporaryInput.remove();}if(!copied)throw new Error('Trình duyệt không cho phép sao chép.');
   }
   if(feedback)feedback.textContent='Đã sao chép vào bộ nhớ tạm.';
  }catch(error){if(feedback)feedback.textContent=error.message||'Không thể sao chép. Vui lòng chọn và sao chép nội dung thủ công.';}
  return;
 }
 const confirmTransfer=event.target.closest('[data-transfer-confirm]');
 if(confirmTransfer){
  confirmTransfer.disabled=true;confirmTransfer.textContent='Đã ghi nhận xác nhận';
  const feedback=modalContent.querySelector('[data-payment-feedback]');
  if(feedback)feedback.textContent='Cảm ơn bạn. Cửa hàng sẽ đối chiếu giao dịch ngân hàng; trạng thái chưa được tự động xác nhận thanh toán.';
 }
});

function sbsShowWishlist(){
 showModal();
 modalBackdrop.classList.remove('product-modal-open');
 modalTitle.textContent='Sản phẩm yêu thích';
 const list=SBS_PRODUCTS.filter(p=>sbsWishlist.has(p.id));
 modalContent.innerHTML=list.length?list.map(p=>`<div class="cart-line"><img src="${p.img}" alt=""><div><strong>${p.name}</strong><small>${p.priceText}</small></div><button type="button" data-wishlist-product="${p.id}">Xem</button></div>`).join(''):'<div class="modal-empty"><span>♡</span><p>Bạn chưa lưu sản phẩm yêu thích.</p></div>';
}
function sbsOpenWishlistProduct(id){
 const product=SBS_PRODUCTS.find(item=>String(item.id)===String(id));
 if(!product)return;
 closeModal();
 let products=sbsFiltered();
 let productIndex=products.findIndex(item=>String(item.id)===String(id));
 if(productIndex<0){
  sbsSearch.value='';
  sbsCategorySelect.value='';
  sbsCategory='';
  sbsBrandFilter='';
  sbsCollectionFilter='';
  sbsConcernFilter='';
  document.querySelectorAll('#categoryChips button').forEach(button=>button.classList.toggle('active',!button.dataset.category));
  document.querySelectorAll('[data-catalog-brand]').forEach(button=>button.classList.toggle('active',!button.dataset.catalogBrand));
  products=sbsFiltered();
  productIndex=products.findIndex(item=>String(item.id)===String(id));
 }
 if(productIndex<0)return;
 sbsPage=Math.floor(productIndex/sbsPageSize)+1;
 sbsRender();
 showPage('products');
 const card=Array.from(sbsGrid.querySelectorAll('[data-product-card]')).find(item=>String(item.dataset.productCard)===String(id));
 sbsOpenDetail(product.id);
 if(!card)return;
 if(wishlistHighlightTimer)clearTimeout(wishlistHighlightTimer);
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  card.scrollIntoView({
   behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',
   block:'center'
  });
  card.classList.remove('wishlist-highlight');
  void card.offsetWidth;
  card.classList.add('wishlist-highlight');
  wishlistHighlightTimer=setTimeout(()=>{
   card.classList.remove('wishlist-highlight');
   wishlistHighlightTimer=null;
  },1500);
 }));
}

// Blog biên tập gắn với hoạt chất và sản phẩm hiện có trong danh mục.
let SBS_BLOG_POSTS = [];
const blogGrid=document.getElementById('blogGrid'),blogCategories=document.getElementById('blogCategories'),blogSearch=document.getElementById('blogSearch');let activeBlogCategory='Tất cả';
const BLOG_CATEGORIES=['Xu hướng','Tin tức','Kiến thức','Chính sách'];
const BLOG_CATEGORY_FILTERS=['Tất cả',...BLOG_CATEGORIES];
function normalizeBlogCategoryKey(category){return String(category??'').trim().replace(/\s+/g,' ').toLocaleLowerCase('vi');}
const BLOG_LEGACY_CATEGORY_BY_TITLE=new Map([
 ['Bắt đầu với retinol: đi chậm để da có thời gian làm quen','Kiến thức'],
 ['Xu hướng tối giản routine: tập trung làm sạch, cấp ẩm và bảo vệ','Xu hướng'],
 ['BHA và tẩy tế bào chết: hiểu cách dùng trước khi thêm vào routine','Tin tức'],
 ['Trước khi đặt mỹ phẩm online: 4 điều nên kiểm tra','Chính sách'],
 ['Đọc bảng thành phần mỹ phẩm: bắt đầu từ đâu?','Tin tức'],
 ['Có sản phẩm mới trong routine? Hãy cập nhật từng bước','Tin tức'],
 ['Ưu tiên hàng rào bảo vệ da: xu hướng chăm sóc bền vững','Xu hướng'],
 ['Chăm sóc da cơ thể cũng cần một routine dễ duy trì','Xu hướng'],
 ['HA và Panthenol: tìm hiểu hai thành phần thường gặp trong dưỡng ẩm','Kiến thức'],
 ['Da dầu có cần dưỡng ẩm không?','Kiến thức'],
 ['Nhận mỹ phẩm đặt online: checklist kiểm tra kiện hàng','Chính sách'],
 ['Cần tư vấn trước khi mua? Chuẩn bị thông tin gì','Chính sách']
].map(([title,category])=>[normalizeBlogCategoryKey(title),category]));
function normalizeBlogCategory(category,title){
 const categoryKey=normalizeBlogCategoryKey(category);
 return BLOG_CATEGORIES.find(name=>normalizeBlogCategoryKey(name)===categoryKey)||BLOG_LEGACY_CATEGORY_BY_TITLE.get(normalizeBlogCategoryKey(title))||'Kiến thức';
}
function renderBlog(){
 if(!blogGrid)return;
 blogCategories.innerHTML=BLOG_CATEGORY_FILTERS.map(name=>'<button type="button" class="blog-category '+(name===activeBlogCategory?'active':'')+'" data-blog-category="'+name+'" aria-pressed="'+(name===activeBlogCategory)+'">'+name+'</button>').join('');
 const query=(blogSearch.value||'').trim().toLocaleLowerCase('vi');
 const activeCategoryKey=normalizeBlogCategoryKey(activeBlogCategory);
 const allCategoryKey=normalizeBlogCategoryKey('Tất cả');
 const posts=SBS_BLOG_POSTS.filter(post=>{
  const matchesCategory=activeCategoryKey===allCategoryKey||normalizeBlogCategoryKey(post.category)===activeCategoryKey;
  const matchesSearch=!query||[post.title,post.excerpt,post.category,post.art].join(' ').toLocaleLowerCase('vi').includes(query);
  return matchesCategory&&matchesSearch;
 });
 document.getElementById('blogResultCount').textContent=posts.length+' bài viết'+(activeCategoryKey!==allCategoryKey?' · '+activeBlogCategory:'');
 animateContentUpdate(blogGrid);
 blogGrid.innerHTML=posts.length?posts.map(post=>'<article class="blog-card" data-category="'+post.category+'"><div class="blog-card-art">'+(post.cover_image?'<img src="'+post.cover_image+'" alt="" loading="lazy">':'')+'<span>'+post.art+'</span></div><div class="blog-card-body"><div class="blog-card-meta"><span>'+post.category+'</span><span>'+post.date+'</span></div><h2>'+post.title+'</h2><p>'+post.excerpt+'</p><button class="blog-read" type="button" data-blog-read="'+post.id+'">ĐỌC BÀI VIẾT ↗</button></div></article>').join(''):SBS_BLOG_POSTS.length?'<div class="blog-empty">Không tìm thấy bài viết phù hợp. Hãy thử từ khóa khác.</div>':'<div class="blog-empty">Chưa có bài viết. Chạy seed.sql trong Supabase để thêm nội dung mẫu.</div>';
 observeGentleCards();
}
blogCategories?.addEventListener('click',e=>{const b=e.target.closest('[data-blog-category]');if(b){activeBlogCategory=b.dataset.blogCategory;renderBlog()}});blogSearch?.addEventListener('input',renderBlog);
skinRoutineTabs?.addEventListener('click',event=>{
 const button=event.target.closest('[data-routine-filter]');
 if(!button)return;
 activeSkinRoutine=button.dataset.routineFilter;
 renderSkinRoutine();
});
document.getElementById('routineExplore')?.addEventListener('click',()=>{
 sbsConcernFilter=activeSkinRoutine==='all'?'':activeSkinRoutine;
 if(sbsConcernSelect)sbsConcernSelect.value=sbsConcernFilter;
 sbsSkinFilter='';if(sbsSkinSelect)sbsSkinSelect.value='';
 sbsCategory='';sbsCategorySelect.value='';sbsBrandFilter='';sbsCollectionFilter='';sbsSearch.value='';sbsSort.value='default';sbsPage=1;
 document.querySelectorAll('#categoryChips button').forEach(button=>button.classList.toggle('active',!button.dataset.category));
 document.querySelectorAll('[data-catalog-brand]').forEach(button=>button.classList.toggle('active',!button.dataset.catalogBrand));
 showPage('products');
 sbsRender();
});
blogGrid?.addEventListener('click',e=>{const b=e.target.closest('[data-blog-read]');if(!b)return;const p=SBS_BLOG_POSTS.find(x=>x.id===b.dataset.blogRead);if(!p)return;modalTitle.textContent='Góc chăm sóc da';modalContent.innerHTML='<article class="blog-article-content"><p class="article-meta">'+p.category+' · '+p.date+'</p><h3>'+p.title+'</h3><p class="article-lead">'+p.lead+'</p>'+p.sections.map(s=>'<h4>'+s[0]+'</h4><p>'+s[1]+'</p>').join('')+'<p class="article-note">'+p.note+'</p></article>';$('.modal').classList.add('blog-article-modal');showModal();});
renderBlog();

sbsSearch?.addEventListener('input',()=>{sbsPage=1;sbsCategory='';sbsBrandFilter='';sbsCollectionFilter='';sbsConcernFilter='';if(sbsConcernSelect)sbsConcernSelect.value='';document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',!x.dataset.catalogBrand));document.querySelectorAll('#categoryChips button').forEach(b=>b.classList.toggle('active',!b.dataset.category));sbsRender();});
sbsCategorySelect?.addEventListener('change',()=>{sbsCategory='';sbsConcernFilter='';if(sbsConcernSelect)sbsConcernSelect.value='';sbsPage=1;document.querySelectorAll('#categoryChips button').forEach(b=>b.classList.toggle('active',!b.dataset.category));sbsRender();});
sbsConcernSelect?.addEventListener('change',()=>{sbsConcernFilter=sbsConcernSelect.value;sbsCategory='';sbsPage=1;sbsRender();});
sbsSkinSelect?.addEventListener('change',()=>{sbsSkinFilter=sbsSkinSelect.value;sbsPage=1;sbsRender();});
sbsSort?.addEventListener('change',()=>{sbsPage=1;sbsRender();});
document.getElementById('categoryChips')?.addEventListener('click',e=>{
 const b=e.target.closest('[data-category]');if(!b)return;
 sbsCategory=b.dataset.category;sbsConcernFilter='';if(sbsConcernSelect)sbsConcernSelect.value='';sbsCategorySelect.value='';sbsSearch.value='';sbsPage=1;
 document.querySelectorAll('#categoryChips button').forEach(x=>x.classList.toggle('active',x===b));sbsRender();
});
document.querySelectorAll('[data-catalog-brand]').forEach(b=>b.addEventListener('click',()=>{sbsBrandFilter=b.dataset.catalogBrand||'';sbsCollectionFilter='';sbsCategory='';sbsConcernFilter='';if(sbsConcernSelect)sbsConcernSelect.value='';sbsCategorySelect.value='';sbsSearch.value='';sbsPage=1;document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',x===b));sbsRender();}));
document.querySelectorAll('[data-brand-filter]').forEach(b=>b.addEventListener('click',()=>{sbsBrandFilter=b.dataset.brandFilter;sbsCollectionFilter='';sbsCategory='';sbsConcernFilter='';if(sbsConcernSelect)sbsConcernSelect.value='';sbsSkinFilter='';if(sbsSkinSelect)sbsSkinSelect.value='';sbsCategorySelect.value='';sbsSearch.value='';sbsPage=1;document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',x.dataset.catalogBrand===sbsBrandFilter));setActiveNav('products');showPage('products');sbsRender();sbsScrollToTop();}));
document.querySelectorAll('[data-collection]').forEach(b=>b.addEventListener('click',()=>{sbsCollectionFilter=b.dataset.collection;sbsBrandFilter='';sbsCategory='';sbsConcernFilter='';if(sbsConcernSelect)sbsConcernSelect.value='';sbsSkinFilter='';if(sbsSkinSelect)sbsSkinSelect.value='';sbsCategorySelect.value='';sbsSearch.value='';sbsPage=1;document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',!x.dataset.catalogBrand));setActiveNav('products');showPage('products');sbsRender();sbsScrollToTop();}));
document.getElementById('productPrev')?.addEventListener('click',()=>{sbsPage--;sbsRender();});
document.getElementById('productNext')?.addEventListener('click',()=>{sbsPage++;sbsRender();});
sbsGrid?.addEventListener('click',e=>{
 if(e.target.closest('#sbsClearFilters')){sbsSearch.value='';sbsCategorySelect.value='';if(sbsConcernSelect)sbsConcernSelect.value='';if(sbsSkinSelect)sbsSkinSelect.value='';sbsCategory='';sbsBrandFilter='';sbsCollectionFilter='';sbsConcernFilter='';sbsSkinFilter='';sbsPage=1;document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',!x.dataset.catalogBrand));sbsRender();return;}
 const detail=e.target.closest('[data-product-detail]');if(detail){sbsOpenDetail(detail.dataset.productDetail);return;}
 const add=e.target.closest('[data-product-add]');if(add){sbsAddCart(add.dataset.productAdd);add.textContent='Đã thêm ✓';setTimeout(()=>{if(add.isConnected)add.textContent='Thêm vào giỏ';},900);return;}
 const heart=e.target.closest('[data-product-heart]');if(heart){sbsToggleWish(heart.dataset.productHeart);}
});
modalContent.addEventListener('click',e=>{
 const wishlistProduct=e.target.closest('[data-wishlist-product]');
 if(wishlistProduct){sbsOpenWishlistProduct(wishlistProduct.dataset.wishlistProduct);return;}
 const add=e.target.closest('[data-product-add]');if(add){sbsAddCart(add.dataset.productAdd);add.textContent='Đã thêm ✓';return;}
 const heart=e.target.closest('[data-product-heart]');if(heart){sbsToggleWish(heart.dataset.productHeart);sbsOpenDetail(heart.dataset.productHeart);return;}
 const remove=e.target.closest('[data-cart-remove]');if(remove){const i=sbsCart.findIndex(x=>x.id===remove.dataset.cartRemove);if(i>=0)sbsCart.splice(i,1);sbsShowCart();sbsUpdateCounts();}
});
document.querySelectorAll('.header-action[data-go="cart"]').forEach(b=>b.addEventListener('click',()=>sbsShowCart()));
document.querySelectorAll('.header-action[data-go="wishlist"]').forEach(b=>b.addEventListener('click',()=>sbsShowWishlist()));
document.getElementById('sbsClearFilters')?.addEventListener('click',()=>{sbsSearch.value='';sbsCategorySelect.value='';if(sbsConcernSelect)sbsConcernSelect.value='';if(sbsSkinSelect)sbsSkinSelect.value='';sbsCategory='';sbsBrandFilter='';sbsCollectionFilter='';sbsConcernFilter='';sbsSkinFilter='';sbsPage=1;document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',!x.dataset.catalogBrand));sbsRender();});
const cachedProducts=readProductCache();
setProductCatalog(cachedProducts||FALLBACK_PRODUCTS,cachedProducts?'cache':'sample');
loadSupabaseProducts().catch(error=>{
 console.error('Không tải được products:',error);
 if(productDataStatus)productDataStatus.textContent='Không thể kết nối Supabase; đang dùng dữ liệu '+(productDataSource==='cache'?'đã lưu trên thiết bị.':'mẫu tạm thời.');
});
initializeSupabase().catch(error=>console.error('Không khởi tạo được Supabase:',error));