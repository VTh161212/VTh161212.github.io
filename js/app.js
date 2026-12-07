import { supabase } from './supabase-client.js';

const $ = (s, root=document) => root.querySelector(s);
const nav = $('#mainNav');
const menuToggle = $('.menu-toggle');
const main = $('main');

// Tách nội dung thành các trang độc lập: chỉ trang đang chọn được hiển thị.
const pageDefinitions = {
  home: ['home', 'brand-marquee', 'intro', 'trust-pillars', 'need-finder', 'featured-home'],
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

const navLinks = [...nav.querySelectorAll('a[href^="#"]')];
function setActiveNav(pageName) {
  navLinks.forEach(link => {
    const active = link.getAttribute('href') === `#${pageName}`;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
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
  if (updateAddress && location.hash !== `#${pageName}`) {
    history.pushState({page: pageName}, '', `#${pageName}`);
  }
  window.scrollTo({top: 0, behavior: 'smooth'});
  document.dispatchEvent(new Event('sbs:page-shown'));
}
menuToggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
});
navLinks.forEach(link => link.addEventListener('click', event => {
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

// Mobile navigation usability enhancements.
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    nav.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.focus();
  }
});
document.addEventListener('click', event => {
  if (window.innerWidth <= 760 && nav.classList.contains('open') &&
      !nav.contains(event.target) && !menuToggle.contains(event.target)) {
    nav.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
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
  const {data:orders,error}=await supabase.from('orders').select('id,customer_name,total_amount,status,created_at').eq('user_id',authUser.id).order('created_at',{ascending:false});
  if(error){modalContent.innerHTML='<p class="muted">Không tải được lịch sử đơn hàng: '+escapeHtml(error.message)+'</p>';return;}
  if(!orders?.length){modalContent.innerHTML='<div class="modal-empty"><span>▤</span><p>Bạn chưa có đơn hàng.</p></div>';return;}
  const {data:items}=await supabase.from('order_items').select('order_id,product_name,quantity,price').in('order_id',orders.map(order=>order.id));
  const itemsByOrder=new Map();
  (items||[]).forEach(item=>itemsByOrder.set(item.order_id,[...(itemsByOrder.get(item.order_id)||[]),item]));
  modalContent.innerHTML='<div class="order-history">'+orders.map(order=>'<article class="order-history-item"><h3>Đơn '+escapeHtml(order.id)+'</h3><p>'+new Date(order.created_at).toLocaleString('vi-VN')+' · '+escapeHtml(order.status||'pending')+'</p><ul>'+(itemsByOrder.get(order.id)||[]).map(item=>'<li>'+escapeHtml(item.product_name)+' × '+item.quantity+' · '+sbsMoney(item.price)+'</li>').join('')+'</ul><strong>'+sbsMoney(order.total_amount)+'</strong></article>').join('')+'</div>';
}
async function initializeSupabase() {
  const {data:sessionData}=await supabase.auth.getSession();
  authUser=sessionData.session?.user||null;
  await loadProfile(authUser);
  supabase.auth.onAuthStateChange((_event,session)=>{
    authUser=session?.user||null;
    loadProfile(authUser).then(()=>{if(!modalBackdrop.hidden&&modalTitle.textContent.includes('Tài khoản'))renderAccountMenu();});
  });
  const [productResult,blogResult]=await Promise.all([
    supabase.from('products').select('id,name,category,price,stock,image_url,description,created_at').order('created_at',{ascending:false}),
    supabase.from('blog_posts').select('id,title,summary,content,cover_image,category,created_at').order('created_at',{ascending:false})
  ]);
  const {data:products,error:productError}=productResult;
  let posts=blogResult.data;
  let postError=blogResult.error;
  if(postError?.message?.includes('column blog_posts.category does not exist')){
    console.warn('Bảng blog_posts chưa có cột category; đang dùng danh mục dự phòng. Chạy blog-categories.sql để lưu danh mục.');
    const legacyBlogResult=await supabase.from('blog_posts').select('id,title,summary,content,cover_image,created_at').order('created_at',{ascending:false});
    posts=legacyBlogResult.data;
    postError=legacyBlogResult.error;
  }
  if(productError)console.error('Không tải được products:',productError.message);
  SBS_PRODUCTS=(products||[]).map(row=>({
    id:escapeHtml(row.id),name:escapeHtml(row.name),brand:escapeHtml((row.description||'').match(/(?:^|\n)Brand: (.+)/)?.[1]||'SKIN BY SARA'),cat:escapeHtml(row.category||'Sản phẩm'),price:row.price,
    priceText:sbsMoney(row.price),volume:'',tag:escapeHtml(row.category||'Sản phẩm'),skin:'',
    active:escapeHtml((row.description||'').replace(/(?:^|\n)Brand: .+(?:\n|$)/,'')),desc:escapeHtml((row.description||'').replace(/(?:^|\n)Brand: .+(?:\n|$)/,'')),img:safeImageUrl(row.image_url),stock:row.stock
  }));
  if(sbsCategorySelect){
    const categories=[...new Set(SBS_PRODUCTS.map(product=>product.cat))].sort((a,b)=>a.localeCompare(b,'vi'));
    sbsCategorySelect.replaceChildren(new Option('Tất cả danh mục',''),...categories.map(category=>new Option(category,category)));
  }
  if(heroProductImage&&SBS_PRODUCTS[0]?.img)heroProductImage.src=SBS_PRODUCTS[0].img;
  homeFeaturedIds=SBS_PRODUCTS.slice(0,8).map(product=>product.id);
  sbsRenderHomeHighlights();sbsRender();
  if(productError)sbsResultCount.textContent='Không tải được sản phẩm: '+productError.message;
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
  voucher: ['Mã ưu đãi', `<div class="modal-empty"><span>％</span><p>Ưu đãi sẽ được cập nhật trong thời gian tới.</p></div>`],
  orders: ['Lịch sử đặt hàng', '<p class="muted">Đang tải đơn hàng...</p>'],
  returns: ['Yêu cầu đổi trả', `<div class="preview-form"><p class="muted">Khu vực gửi yêu cầu đổi trả sẽ được cập nhật khi website triển khai chính thức.</p><label>Mã đơn hàng<input placeholder="Nhập mã đơn hàng"></label><label>Nội dung yêu cầu<textarea rows="3" placeholder="Mô tả yêu cầu của bạn"></textarea></label><button class="btn btn-dark" type="button">Gửi yêu cầu</button><small>Biểu mẫu minh họa, chưa gửi hoặc lưu thông tin.</small></div>`],
  login: ['Đăng nhập', `<form class="preview-form" data-auth-form="login"><label>Email<input name="email" type="email" autocomplete="email" required placeholder="email@example.com"></label><label>Mật khẩu<input name="password" type="password" autocomplete="current-password" required minlength="6"></label><button class="btn btn-dark" type="submit">Đăng nhập</button><p class="muted" data-auth-message></p><button type="button" class="text-link" data-view="register">Tạo tài khoản</button></form>`],
  register: ['Tạo tài khoản', `<form class="preview-form" data-auth-form="register"><label>Họ và tên<input name="full_name" autocomplete="name" required maxlength="120" placeholder="Tên của bạn"></label><label>Số điện thoại<input name="phone" type="tel" autocomplete="tel" maxlength="30" placeholder="09xx xxx xxx"></label><label>Email<input name="email" type="email" autocomplete="email" required placeholder="email@example.com"></label><label>Mật khẩu<input name="password" type="password" autocomplete="new-password" required minlength="6"></label><button class="btn btn-dark" type="submit">Đăng ký</button><p class="muted" data-auth-message></p><button type="button" class="text-link" data-view="login">Đã có tài khoản? Đăng nhập</button></form>`],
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
        <p>Miễn phí giao hàng cho đơn hàng có giá trị từ 500.000đ sau khi áp dụng ưu đãi (nếu có). Với đơn dưới mức này, phí vận chuyển được hiển thị khi xác nhận đơn và phụ thuộc địa chỉ nhận hàng, khối lượng cùng đơn vị vận chuyển.</p>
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
        <p>Thông tin được sử dụng để xác nhận/giao đơn, hỗ trợ sau mua, xử lý đổi trả và gửi cập nhật liên quan đến dịch vụ. Khách hàng có thể liên hệ cửa hàng để cập nhật hoặc yêu cầu xóa thông tin tài khoản, trong phạm vi không trái với nghĩa vụ lưu trữ theo quy định.</p>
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
  modalBackdrop.hidden = false;
}

function openPolicyModal(key) {
  const policy = policyViews[key];
  if (!policy) return;
  modalBackdrop.classList.remove('product-modal-open');
  $('.modal').classList.remove('checkout-modal', 'blog-article-modal');
  $('.modal').classList.add('policy-modal');
  modalTitle.textContent = policy[0];
  modalContent.innerHTML = policy[1];
  modalBackdrop.hidden = false;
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
      const {data,error}=await supabase.auth.signUp({email:values.email,password:values.password,options:{data:{full_name:values.full_name,phone:values.phone||null}}});
      if(error)throw error;
      if(data.user&&data.session){
        const {error:profileError}=await supabase.from('profiles').upsert({id:data.user.id,full_name:values.full_name,phone:values.phone||null},{onConflict:'id'});
        if(profileError)throw profileError;
      }
      if(data.session){authUser=data.user;await loadProfile(authUser);renderAccountMenu();}
      else message.textContent='Đã tạo tài khoản. Hãy xác nhận email rồi đăng nhập.';
    }else{
      const {data,error}=await supabase.auth.signInWithPassword({email:values.email,password:values.password});
      if(error)throw error;
      authUser=data.user;await loadProfile(authUser);openModal('account');
    }
  }catch(error){message.textContent=error.message||'Không thể hoàn tất yêu cầu.';}
  finally{submit.disabled=false;}
});
function closeModal() {
  modalBackdrop.hidden = true;
  modalBackdrop.classList.remove('product-modal-open');
  $('.modal').classList.remove('blog-article-modal', 'checkout-modal', 'policy-modal', 'brand-story-modal');
}
$('#modalClose').addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', e => { if (e.target === modalBackdrop) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modalBackdrop.hidden) closeModal(); });
$('#contactForm').addEventListener('submit', e => {
  e.preventDefault();
  modalTitle.textContent = 'Cảm ơn bạn';
  modalContent.textContent = 'Đây là biểu mẫu xem trước. Chưa có dữ liệu nào được gửi hoặc lưu trữ.';
  modalBackdrop.hidden = false;
  e.target.reset();
});


// Seller chat: local UI preview only; no real seller connection or message storage.
const chatLauncher = $('#chatLauncher');
const sellerChat = $('#sellerChat');
const chatClose = $('#chatClose');
const chatForm = $('#chatForm');
const chatInput = $('#chatInput');
const chatMessages = $('#chatMessages');

function toggleSellerChat(forceOpen) {
  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : sellerChat.hidden;
  sellerChat.hidden = !shouldOpen;
  chatLauncher.setAttribute('aria-expanded', String(shouldOpen));
  if (shouldOpen) chatInput.focus();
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
chatForm.addEventListener('submit', event => {
  event.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;
  addChatMessage(message, 'visitor');
  chatInput.value = '';
  window.setTimeout(() => {
    addChatMessage('Cảm ơn bạn đã nhắn tin! Đây là bản demo giao diện nên tin nhắn chưa được chuyển đến nhân viên tư vấn. Khi triển khai chính thức, khung chat có thể kết nối với người bán.', 'seller');
  }, 450);
});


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
function openRoutineQuiz(){quizStep=0;quizAnswers=[];modalTitle.textContent='Khám phá chu trình của bạn';renderQuiz();modalBackdrop.hidden=false;}
$('#openRoutineQuiz')?.addEventListener('click',openRoutineQuiz);
modalContent.addEventListener('click',event=>{
 const option=event.target.closest('[data-quiz-option]');
 if(option){quizAnswers[quizStep]=quizQuestions[quizStep].options[Number(option.dataset.quizOption)];renderQuiz();return;}
 if(event.target.closest('[data-quiz-next]')){if(quizAnswers[quizStep]){quizStep++;renderQuiz();}return;}
 if(event.target.closest('[data-quiz-back]')){quizStep=Math.max(0,quizStep-1);renderQuiz();return;}
 if(event.target.closest('[data-quiz-restart]')){openRoutineQuiz();return;}
 if(event.target.closest('[data-navigate-products]')){modalBackdrop.hidden=true;showPage('products');return;}
 const tag=event.target.closest('[data-search-tag]');
 if(tag){const input=$('#modalSearchInput');if(input)input.value=tag.dataset.searchTag;}
});
document.querySelectorAll('.quick-chips button').forEach(button=>button.addEventListener('click',()=>{
 const question=button.dataset.quickQuestion;
 addChatMessage(question,'visitor');
 const replies={
  sensitive:'Với làn da nhạy cảm, bạn có thể ưu tiên quy trình tối giản: làm sạch dịu nhẹ, dưỡng ẩm và chống nắng. Đây là gợi ý chung trong bản demo; hãy thử sản phẩm mới trên vùng da nhỏ trước khi dùng rộng rãi.',
  shipping:'Chính sách giao hàng và đổi trả chính thức sẽ được cập nhật tại đây khi website đi vào vận hành. Mục tiêu giao diện hiện tại là minh họa vị trí hiển thị thông tin.',
  order:'Đây là khung chat mô phỏng nên chưa thể tra cứu đơn hàng thật. Khi triển khai chính thức, chức năng này sẽ kết nối với hệ thống quản lý đơn.'
 };
 addChatMessage(replies[button.dataset.reply]||'Cảm ơn bạn đã quan tâm! Đây là phản hồi tự động của bản demo.','seller');
}));

/* Product catalog data and interactions */
let SBS_PRODUCTS = [];
const heroProductImage=document.getElementById('heroProductImage');
const homeProductGrid=document.getElementById('homeProductGrid');
let homeFeaturedIds=[];
const homeCarouselProgress=document.getElementById('homeCarouselProgress'),homeCarouselLabel=document.getElementById('homeCarouselLabel');
let homeCarouselIndex=0,homeCarouselTimer=null,homeCarouselResetTimer=null,homeCarouselHovered=false,homeCarouselRenderedCount=0;
function homeCarouselVisibleCount(){return window.matchMedia('(max-width:560px)').matches?1:window.matchMedia('(max-width:950px)').matches?2:4}
function homeCarouselCardMarkup(id,isClone=false){
 const product=SBS_PRODUCTS.find(item=>item.id===id);if(!product)return '';
 const hidden=isClone?' aria-hidden="true"':'',tabindex=isClone?' tabindex="-1"':'';
 return '<article class="home-product-card"'+hidden+'><button type="button" class="home-product-image-button" data-home-detail="'+product.id+'" aria-label="Xem '+product.name+'"'+tabindex+'><img src="'+product.img+'" alt="'+product.name+'" loading="lazy"></button><div class="home-product-info"><span class="home-product-brand">'+product.brand+'</span><h3>'+product.name+'</h3><p>'+product.active+'</p><div class="home-product-bottom"><span class="home-product-price">'+product.priceText+'</span><span class="home-product-actions"><button class="home-product-detail" type="button" data-home-detail="'+product.id+'"'+tabindex+'>Chi tiết</button><button class="home-product-buy" type="button" data-buy-now="'+product.id+'"'+tabindex+'>Mua ngay</button></span></div></div></article>';
}
function updateHomeCarousel(){
 if(!homeProductGrid)return;
 const length=homeFeaturedIds.length,count=homeCarouselVisibleCount();
 if(!length){homeProductGrid.style.transform='translate3d(0,0,0)';if(homeCarouselProgress)homeCarouselProgress.style.width='0%';if(homeCarouselLabel)homeCarouselLabel.textContent='00 / 00';return;}
 const card=homeProductGrid.querySelector('.home-product-card');if(!card)return;
 const gap=parseFloat(getComputedStyle(homeProductGrid).gap)||0,step=card.getBoundingClientRect().width+gap;
 const visualIndex=homeCarouselIndex<0?count-1:homeCarouselIndex>=length?count+length:count+homeCarouselIndex;
 const displayIndex=((homeCarouselIndex%length)+length)%length;
 homeProductGrid.style.transform='translate3d('+(-visualIndex*step)+'px,0,0)';
 if(homeCarouselProgress)homeCarouselProgress.style.width=((displayIndex+1)/length*100)+'%';
 if(homeCarouselLabel)homeCarouselLabel.textContent=String(displayIndex+1).padStart(2,'0')+' / '+String(length).padStart(2,'0');
}
function stopAutoplay(){if(homeCarouselTimer){clearInterval(homeCarouselTimer);homeCarouselTimer=null;}}
function resetHomeCarouselWrap(){
 const length=homeFeaturedIds.length;
 if(!homeProductGrid||!length||(homeCarouselIndex!==-1&&homeCarouselIndex!==length))return;
 if(homeCarouselResetTimer){clearTimeout(homeCarouselResetTimer);homeCarouselResetTimer=null;}
 homeCarouselIndex=homeCarouselIndex===-1?length-1:0;
 homeProductGrid.style.transition='none';
 updateHomeCarousel();
 void homeProductGrid.offsetWidth;
 homeProductGrid.style.transition='';
}
function scheduleHomeCarouselWrapReset(){if(homeCarouselResetTimer)clearTimeout(homeCarouselResetTimer);homeCarouselResetTimer=setTimeout(resetHomeCarouselWrap,950);}
function advanceHomeCarousel(direction=1){
 const length=homeFeaturedIds.length;if(length<2)return;
 if(homeCarouselIndex===-1||homeCarouselIndex===length)resetHomeCarouselWrap();
 if(direction>0&&homeCarouselIndex===length-1){homeCarouselIndex=length;updateHomeCarousel();scheduleHomeCarouselWrapReset();return;}
 if(direction<0&&homeCarouselIndex===0){homeCarouselIndex=-1;updateHomeCarousel();scheduleHomeCarouselWrapReset();return;}
 homeCarouselIndex=(homeCarouselIndex+direction+length)%length;updateHomeCarousel();
}
function startAutoplay(){stopAutoplay();if(homeCarouselHovered||homeFeaturedIds.length<2)return;homeCarouselTimer=setInterval(()=>advanceHomeCarousel(1),3000);}
function sbsRenderHomeHighlights(){
 if(!homeProductGrid)return;
 if(homeCarouselResetTimer){clearTimeout(homeCarouselResetTimer);homeCarouselResetTimer=null;}
 homeCarouselIndex=homeFeaturedIds.length?((homeCarouselIndex%homeFeaturedIds.length)+homeFeaturedIds.length)%homeFeaturedIds.length:0;
 const count=homeCarouselVisibleCount(),length=homeFeaturedIds.length;
 const leadingIds=length?Array.from({length:count},(_,index)=>homeFeaturedIds[(length-count+index%length+length)%length]):[];
 const trailingIds=length?Array.from({length:count},(_,index)=>homeFeaturedIds[index%length]):[];
 homeProductGrid.style.transition='none';
 homeProductGrid.innerHTML=leadingIds.map(id=>homeCarouselCardMarkup(id,true)).concat(homeFeaturedIds.map(id=>homeCarouselCardMarkup(id)),trailingIds.map(id=>homeCarouselCardMarkup(id,true))).join('');
 homeCarouselRenderedCount=count;
 if(length)observeGentleCards();
 updateHomeCarousel();
 void homeProductGrid.offsetWidth;
 homeProductGrid.style.transition='';
 startAutoplay();
}
document.getElementById('homeCarouselNext')?.addEventListener('click',()=>{advanceHomeCarousel(1);startAutoplay();});
document.getElementById('homeCarouselPrev')?.addEventListener('click',()=>{advanceHomeCarousel(-1);startAutoplay();});
homeProductGrid?.addEventListener('mouseover',event=>{if(event.target.closest('.home-product-card')&&!homeCarouselHovered){homeCarouselHovered=true;stopAutoplay();}});
homeProductGrid?.addEventListener('mouseout',event=>{const card=event.target.closest('.home-product-card');if(card&&!card.contains(event.relatedTarget)&&!event.relatedTarget?.closest?.('.home-product-card')){homeCarouselHovered=false;startAutoplay();}});
window.addEventListener('resize',()=>{if(homeCarouselVisibleCount()!==homeCarouselRenderedCount){sbsRenderHomeHighlights();return;}updateHomeCarousel();startAutoplay();});
sbsRenderHomeHighlights();
homeProductGrid?.addEventListener('click',event=>{const button=event.target.closest('[data-home-detail]');if(button)sbsOpenDetail(button.dataset.homeDetail);});

const gentleMotionQuery=window.matchMedia('(prefers-reduced-motion: reduce)');
let gentleMotionObserver=null;
function observeGentleCards(){
 const elements=document.querySelectorAll('.page-view.is-active > section,.page-view.is-active .hero-copy,.page-view.is-active .section-heading,.page-view.is-active .trust-item,.page-view.is-active .home-need-card,.page-view.is-active .home-product-card,.page-view.is-active .product-card,.page-view.is-active .blog-card,.page-view.is-active .collection-card,.page-view.is-active .brand-card-curated,.page-view.is-active .about-intro,.page-view.is-active .about-value,.page-view.is-active .contact-form');
 if(gentleMotionQuery.matches||!('IntersectionObserver' in window)){
  elements.forEach(element=>element.classList.add('motion-reveal','motion-visible'));
  return;
 }
 if(!gentleMotionObserver)gentleMotionObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
  if(entry.isIntersecting){
   entry.target.classList.add('motion-visible');
   gentleMotionObserver.unobserve(entry.target);
  }
 }),{threshold:.08,rootMargin:'0px 0px -35px 0px'});
 elements.forEach(element=>{
  element.classList.add('motion-reveal');
  if(!element.classList.contains('motion-visible'))gentleMotionObserver.observe(element);
 });
}
observeGentleCards();
document.addEventListener('sbs:page-shown',observeGentleCards);

const sbsCart = [];
const sbsWishlist = new Set();
let sbsPage = 1;
const sbsPageSize = 8;
let wishlistHighlightTimer = null;
let sbsCategory = '';
let sbsBrandFilter = '';
let sbsCollectionFilter = '';
let sbsConcernFilter = '';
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
const sbsGrid = document.getElementById('productGrid');
const sbsSearch = document.getElementById('productSearch');
const sbsCategorySelect = document.getElementById('productCategorySelect');
const sbsSort = document.getElementById('productSort');
const sbsResultCount = document.getElementById('productResultCount');

function sbsMoney(value){return value == null ? 'Giá đang cập nhật' : new Intl.NumberFormat('vi-VN').format(value)+'₫';}
function sbsMatchesSkinConcern(product,concern){
 const text=[product.name,product.brand,product.cat,product.active,product.tag].join(' ').toLocaleLowerCase('vi');
 return (skinConcernKeywords[concern]||[]).some(keyword=>text.includes(keyword))||(concern==='hydration'&&/\bha\b/i.test(text));
}
function sbsFiltered(){
 const q=(sbsSearch?.value||'').trim().toLocaleLowerCase('vi');
 const cat=sbsCategory || sbsCategorySelect?.value || '';
 let list=SBS_PRODUCTS.filter(p=>{
  const text=[p.name,p.brand,p.cat,p.active,p.skin,p.tag].join(' ').toLocaleLowerCase('vi');
  const collectionCategories={age:['chống lão hóa'],hydrate:['dưỡng ẩm','phục hồi'],exfoliate:['tẩy tế bào chết'],daily:['làm sạch','tẩy trang','dưỡng thể']};
  const collectionMatch=!sbsCollectionFilter||(collectionCategories[sbsCollectionFilter]||[]).some(value=>p.cat.toLocaleLowerCase('vi').includes(value));
  const concernMatch=!sbsConcernFilter||sbsMatchesSkinConcern(p,sbsConcernFilter);
  return (!q||text.includes(q)) && (!cat||p.cat===cat) && (!sbsBrandFilter||p.brand===sbsBrandFilter) && collectionMatch && concernMatch;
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
 });
}
function sbsRender(){
 if(!sbsGrid)return;
 const list=sbsFiltered(),pages=Math.max(1,Math.ceil(list.length/sbsPageSize));
 sbsPage=Math.min(sbsPage,pages);
 const shown=list.slice((sbsPage-1)*sbsPageSize,sbsPage*sbsPageSize);
 sbsResultCount.textContent=`${list.length} sản phẩm${sbsCategory||sbsCategorySelect?.value?' trong danh mục đã chọn':''}${sbsConcernFilter?' · '+skinConcernLabels[sbsConcernFilter]:''}${sbsBrandFilter?' · '+sbsBrandFilter:''}`;
 sbsGrid.innerHTML=shown.length?shown.map(p=>`
 <article class="product-card" data-product-card="${p.id}">
  <button type="button" class="product-photo" data-product-detail="${p.id}" aria-label="Xem ${p.name}">
   <img src="${p.img}" alt="${p.name}" loading="lazy">
   <span class="product-tag">${p.tag}</span>
  </button>
  <button type="button" class="product-heart ${sbsWishlist.has(p.id)?'is-saved':''}" data-product-heart="${p.id}" aria-label="Thêm ${p.name} vào yêu thích">${sbsWishlist.has(p.id)?'♥':'♡'}</button>
  <div class="product-info">
   <span class="product-brand">${p.brand}</span>
   <button type="button" class="product-title-link" data-product-detail="${p.id}"><h3 class="product-title">${p.name}</h3></button>
   <span class="product-volume">${p.volume}</span>
   <p class="product-highlights">${p.active}</p>
   <div class="product-price-row"><span class="product-price">${p.priceText}</span></div>
   <div class="product-card-actions"><button type="button" class="product-add" data-product-add="${p.id}">Thêm vào giỏ</button><button type="button" class="product-buy-now" data-buy-now="${p.id}">Mua ngay</button><button type="button" class="product-view" data-product-detail="${p.id}">Chi tiết ↗</button></div>
  </div>
 </article>`).join(''):`<div class="product-empty"><h3>${SBS_PRODUCTS.length?'Chưa tìm thấy sản phẩm phù hợp':'Chưa có dữ liệu sản phẩm'}</h3><p>${SBS_PRODUCTS.length?'Thử từ khóa khác hoặc chọn lại danh mục.':'Chạy seed.sql trong Supabase để thêm sản phẩm mẫu.'}</p>${SBS_PRODUCTS.length?'<button type="button" class="btn btn-outline" id="sbsClearFilters">Xóa bộ lọc</button>':''}</div>`;
 document.getElementById('productPageLabel').textContent=`${sbsPage} / ${pages}`;
 document.getElementById('productPrev').disabled=sbsPage<=1;
 document.getElementById('productNext').disabled=sbsPage>=pages;
 sbsUpdateCounts();
 observeGentleCards();
}
function sbsOpenDetail(id){
 const p=SBS_PRODUCTS.find(x=>String(x.id)===String(id)); if(!p)return;
 $('.modal').classList.remove('blog-article-modal','checkout-modal');
 modalTitle.textContent='Thông tin sản phẩm';modalBackdrop.classList.add('product-modal-open');
 modalContent.innerHTML=`<div class="product-detail"><div class="detail-visual"><span class="detail-brand-pill">${p.brand}</span><img src="${p.img}" alt="${p.name}"><span class="detail-visual-caption">SKIN BY SARA · PRODUCT SELECTION</span></div><div class="detail-copy"><p class="eyebrow">${p.cat}</p><h3>${p.name}</h3><div class="detail-price">${p.priceText}</div><p class="detail-volume">${p.volume}</p><p class="detail-desc">${p.desc}</p><div class="detail-highlight"><span class="detail-highlight-label">THÀNH PHẦN / ĐIỂM NỔI BẬT</span><p>${p.active}</p></div><div class="detail-facts"><div><span>Thương hiệu</span><strong>${p.brand}</strong></div><div><span>Loại da / nhu cầu</span><strong>${p.skin}</strong></div><div><span>Danh mục</span><strong>${p.cat}</strong></div></div><div class="detail-actions"><button class="detail-add" type="button" data-product-add="${p.id}">Thêm vào giỏ</button><button class="detail-buy-now" type="button" data-buy-now="${p.id}">Mua ngay</button><button class="detail-save" type="button" data-product-heart="${p.id}">${sbsWishlist.has(p.id)?'♥ Đã yêu thích':'♡ Lưu yêu thích'}</button></div><p class="detail-disclaimer">Thông tin được trình bày theo danh sách sản phẩm bạn cung cấp. Với sản phẩm có giá hoặc quy cách đang cập nhật, vui lòng liên hệ cửa hàng để xác nhận trước khi đặt.</p></div></div>`;
 modalBackdrop.hidden=false;
}
function sbsAddCart(id){
 const p=SBS_PRODUCTS.find(x=>x.id===id);if(!p)return;
 const found=sbsCart.find(x=>x.id===id);if(found)found.qty++;else sbsCart.push({...p,qty:1});
 sbsUpdateCounts();
}
function sbsToggleWish(id){
 if(sbsWishlist.has(id))sbsWishlist.delete(id);else sbsWishlist.add(id);
 sbsRender();
}
function sbsShowCart(){
 modalBackdrop.classList.remove('product-modal-open');$('.modal').classList.remove('blog-article-modal','checkout-modal');modalTitle.textContent='Giỏ hàng';
 if(!sbsCart.length){modalContent.innerHTML='<div class="modal-empty"><span>♡</span><p>Giỏ hàng của bạn hiện đang trống.</p><button type="button" class="btn btn-outline" data-navigate-products>Tiếp tục khám phá</button></div>';return;}
 const total=sbsCart.reduce((sum,p)=>sum+(p.price||0)*p.qty,0),unknown=sbsCart.some(p=>p.price==null);
 const lines=sbsCart.map(p=>'<div class="cart-line"><img src="'+p.img+'" alt=""><div><strong>'+p.name+'</strong><small>'+p.priceText+' · SL: '+p.qty+'</small></div><button type="button" data-cart-remove="'+p.id+'">Xóa</button></div>').join('');
 modalContent.innerHTML='<div>'+lines+'</div><div class="cart-total"><span>Tạm tính</span><span>'+(unknown?'Cần xác nhận giá':sbsMoney(total))+'</span></div><p class="muted">Giỏ hàng lưu tạm trong phiên trình duyệt.</p><button type="button" class="checkout-primary" data-checkout-start>Tiến hành đặt hàng →</button>';
}
let sbsCheckoutItems=[],sbsCheckoutFromCart=false;
function sbsOpenCheckout(items,fromCart){
 $('.modal').classList.add('checkout-modal');
 sbsCheckoutFromCart=Boolean(fromCart);sbsCheckoutItems=items.map(p=>Object.assign({},p));const total=items.reduce((n,p)=>n+(p.price||0)*p.qty,0),unknown=items.some(p=>p.price==null);
 const summary=items.map(p=>'<div class="checkout-item"><img src="'+p.img+'" alt=""><div><strong>'+p.name+'</strong><small>'+p.priceText+' · SL: '+p.qty+'</small></div></div>').join('');
 modalTitle.textContent='Thông tin đặt hàng';
 modalContent.innerHTML='<div class="checkout-layout"><div class="checkout-summary"><p class="eyebrow">ĐƠN HÀNG CỦA BẠN</p>'+summary+'<div class="cart-total"><span>Tạm tính</span><strong>'+(unknown?'Cần xác nhận giá':sbsMoney(total))+'</strong></div></div><form id="checkoutForm" class="checkout-form"><label>Họ và tên<input name="customerName" autocomplete="name" value="'+escapeHtml(currentProfile?.full_name||'')+'" required maxlength="100" placeholder="Tên người nhận"></label><label>Số điện thoại<input name="phone" type="tel" autocomplete="tel" value="'+escapeHtml(currentProfile?.phone||'')+'" required pattern="[0-9+(). -]{9,18}" placeholder="09xx xxx xxx"></label><label>Địa chỉ nhận hàng<textarea name="address" autocomplete="street-address" rows="2" required maxlength="300" placeholder="Số nhà, đường, phường/xã, tỉnh/thành">'+escapeHtml(currentProfile?.address||'')+'</textarea></label><fieldset><legend>Phương thức thanh toán</legend><label class="checkout-radio"><input type="radio" name="payment" value="cod" checked><span>Thanh toán khi nhận hàng</span></label><label class="checkout-radio"><input type="radio" name="payment" value="transfer"><span>Chuyển khoản</span></label></fieldset><p class="checkout-demo-note" data-order-message></p><button class="checkout-primary" type="submit">Xác nhận đặt hàng →</button></form></div>';
 modalBackdrop.hidden=false;
}
async function sbsShowCheckoutConfirmation(form){
 const submitButton=form.querySelector('[type="submit"]');
 const data=new FormData(form),name=String(data.get('customerName')||''),phone=String(data.get('phone')||''),address=String(data.get('address')||''),payment=String(data.get('payment')||'cod');
 const user=authUser;
 if(!user){openModal('login');return;}
 if(sbsCheckoutItems.some(item=>item.price==null||!Number.isFinite(Number(item.price)))){form.querySelector('[data-order-message]').textContent='Sản phẩm chưa có giá hợp lệ nên chưa thể đặt hàng.';return;}
 submitButton.disabled=true;
 try{
  const total=sbsCheckoutItems.reduce((sum,item)=>sum+Number(item.price)*item.qty,0);
  const {data:order,error}=await supabase.from('orders').insert({user_id:user.id,customer_name:name,customer_phone:phone,shipping_address:address,payment_method:payment,total_amount:total,status:'pending'}).select('id').single();
  if(error)throw error;
  const orderItems=sbsCheckoutItems.map(item=>({order_id:order.id,product_id:item.id,product_name:item.name,quantity:item.qty,price:Number(item.price)}));
  const {error:itemsError}=await supabase.from('order_items').insert(orderItems);
  if(itemsError){await supabase.from('orders').delete().eq('id',order.id);throw itemsError;}
  await supabase.from('profiles').upsert({id:user.id,full_name:name,phone,address},{onConflict:'id'});
  modalTitle.textContent='Đặt hàng thành công';
  modalContent.innerHTML='<div class="checkout-success"><span class="checkout-success-icon">✓</span><p class="eyebrow">ĐƠN HÀNG ĐÃ ĐƯỢC GHI NHẬN</p><h3 id="checkoutThanks"></h3><p>Mã đơn: <strong>'+escapeHtml(order.id)+'</strong></p><div class="cart-total"><span>Tổng cộng</span><strong>'+sbsMoney(total)+'</strong></div><button type="button" class="btn btn-outline" data-view="orders">Xem lịch sử đơn hàng</button></div>';
  document.getElementById('checkoutThanks').textContent='Cảm ơn '+name;
  if(sbsCheckoutFromCart)sbsCart.splice(0,sbsCart.length);
  sbsUpdateCounts();
 }catch(error){
  console.error(error);
  form.querySelector('[data-order-message]').textContent=error.message||'Không thể lưu đơn hàng. Hãy kiểm tra quyền truy cập bảng orders và order_items.';
  submitButton.disabled=false;
 }
}
document.addEventListener('click',e=>{const buy=e.target.closest('[data-buy-now]');if(buy){const p=SBS_PRODUCTS.find(x=>x.id===buy.dataset.buyNow);if(p)sbsOpenCheckout([{...p,qty:1}]);return;}const checkout=e.target.closest('[data-checkout-start]');if(checkout&&sbsCart.length)sbsOpenCheckout(sbsCart,true);});
document.addEventListener('submit',e=>{if(e.target.id==='checkoutForm'){e.preventDefault();if(e.target.reportValidity())sbsShowCheckoutConfirmation(e.target);}});

function sbsShowWishlist(){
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
  card.scrollIntoView({behavior:'smooth',block:'center'});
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
 sbsCategory='';sbsCategorySelect.value='';sbsBrandFilter='';sbsCollectionFilter='';sbsSearch.value='';sbsPage=1;
 document.querySelectorAll('[data-catalog-brand]').forEach(button=>button.classList.toggle('active',!button.dataset.catalogBrand));
 showPage('products');
 sbsRender();
});
blogGrid?.addEventListener('click',e=>{const b=e.target.closest('[data-blog-read]');if(!b)return;const p=SBS_BLOG_POSTS.find(x=>x.id===b.dataset.blogRead);if(!p)return;modalTitle.textContent='Góc chăm sóc da';modalContent.innerHTML='<article class="blog-article-content"><p class="article-meta">'+p.category+' · '+p.date+'</p><h3>'+p.title+'</h3><p class="article-lead">'+p.lead+'</p>'+p.sections.map(s=>'<h4>'+s[0]+'</h4><p>'+s[1]+'</p>').join('')+'<p class="article-note">'+p.note+'</p></article>';$('.modal').classList.add('blog-article-modal');modalBackdrop.hidden=false});
$('#modalClose').addEventListener('click',()=>$('.modal').classList.remove('blog-article-modal','policy-modal'));modalBackdrop.addEventListener('click',e=>{if(e.target===modalBackdrop)modalBackdrop.classList.remove('blog-article-modal','policy-modal')});renderBlog();

sbsSearch?.addEventListener('input',()=>{sbsPage=1;sbsCategory='';sbsBrandFilter='';sbsCollectionFilter='';sbsConcernFilter='';document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',!x.dataset.catalogBrand));document.querySelectorAll('#categoryChips button').forEach(b=>b.classList.toggle('active',!b.dataset.category));sbsRender();});
sbsCategorySelect?.addEventListener('change',()=>{sbsCategory='';sbsConcernFilter='';sbsPage=1;document.querySelectorAll('#categoryChips button').forEach(b=>b.classList.toggle('active',!b.dataset.category));sbsRender();});
sbsSort?.addEventListener('change',()=>{sbsPage=1;sbsRender();});
document.getElementById('categoryChips')?.addEventListener('click',e=>{
 const b=e.target.closest('[data-category]');if(!b)return;
 sbsCategory=b.dataset.category;sbsConcernFilter='';sbsCategorySelect.value='';sbsSearch.value='';sbsPage=1;
 document.querySelectorAll('#categoryChips button').forEach(x=>x.classList.toggle('active',x===b));sbsRender();
});
document.querySelectorAll('[data-catalog-brand]').forEach(b=>b.addEventListener('click',()=>{sbsBrandFilter=b.dataset.catalogBrand||'';sbsCollectionFilter='';sbsCategory='';sbsConcernFilter='';sbsCategorySelect.value='';sbsSearch.value='';sbsPage=1;document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',x===b));sbsRender();}));
document.querySelectorAll('[data-brand-filter]').forEach(b=>b.addEventListener('click',()=>{sbsBrandFilter=b.dataset.brandFilter;sbsCollectionFilter='';sbsCategory='';sbsConcernFilter='';sbsCategorySelect.value='';sbsSearch.value='';sbsPage=1;document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',x.dataset.catalogBrand===sbsBrandFilter));setActiveNav('products');showPage('products');sbsRender();window.scrollTo({top:0,behavior:'smooth'});}));
document.querySelectorAll('[data-collection]').forEach(b=>b.addEventListener('click',()=>{sbsCollectionFilter=b.dataset.collection;sbsBrandFilter='';sbsCategory='';sbsConcernFilter='';sbsCategorySelect.value='';sbsSearch.value='';sbsPage=1;document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',!x.dataset.catalogBrand));setActiveNav('products');showPage('products');sbsRender();window.scrollTo({top:0,behavior:'smooth'});}));
document.getElementById('productPrev')?.addEventListener('click',()=>{sbsPage--;sbsRender();});
document.getElementById('productNext')?.addEventListener('click',()=>{sbsPage++;sbsRender();});
sbsGrid?.addEventListener('click',e=>{
 if(e.target.closest('#sbsClearFilters')){sbsSearch.value='';sbsCategorySelect.value='';sbsCategory='';sbsBrandFilter='';sbsCollectionFilter='';sbsConcernFilter='';sbsPage=1;document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',!x.dataset.catalogBrand));sbsRender();return;}
 const detail=e.target.closest('[data-product-detail]');if(detail){sbsOpenDetail(detail.dataset.productDetail);return;}
 const add=e.target.closest('[data-product-add]');if(add){sbsAddCart(add.dataset.productAdd);add.textContent='Đã thêm ✓';setTimeout(()=>{if(add.isConnected)add.textContent='Thêm giỏ hàng';},900);return;}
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
document.getElementById('sbsClearFilters')?.addEventListener('click',()=>{sbsSearch.value='';sbsCategorySelect.value='';sbsCategory='';sbsBrandFilter='';sbsCollectionFilter='';sbsConcernFilter='';sbsPage=1;document.querySelectorAll('[data-catalog-brand]').forEach(x=>x.classList.toggle('active',!x.dataset.catalogBrand));sbsRender();});
sbsRender();
initializeSupabase().catch(error=>{
 console.error('Không khởi tạo được Supabase:',error);
 sbsResultCount.textContent='Không thể kết nối Supabase.';
});