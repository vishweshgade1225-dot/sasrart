// Everything under /admin is loaded as a separate bundle, so visitors never download it.
export { default as AdminLayout } from './AdminLayout.jsx';
export { Login, ForgotPassword, ResetPassword } from './AuthPages.jsx';
export { default as Dashboard } from './Dashboard.jsx';
export { default as Products } from './Products.jsx';
export { default as ProductEditor } from './ProductEditor.jsx';
export { default as Categories } from './Categories.jsx';
export { default as Content } from './Content.jsx';
export { default as Faqs } from './Faqs.jsx';
export { default as Account } from './Account.jsx';
