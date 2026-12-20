import { lazy, Suspense } from 'react';
import { createBrowserRouter, createHashRouter, RouterProvider, Outlet } from 'react-router-dom';
import { SiteProvider } from './context/SiteContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { UiProvider } from './context/UiContext.jsx';
import { BASE, USE_HASH_ROUTER } from './lib/config.js';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Collections from './pages/Collections.jsx';
import ProductPage from './pages/ProductPage.jsx';
import About from './pages/About.jsx';
import CustomOrder from './pages/CustomOrder.jsx';
import Contact from './pages/Contact.jsx';
import Favorites from './pages/Favorites.jsx';
import NotFound from './pages/NotFound.jsx';

const admin = () => import('./admin/index.jsx');
const lazyAdmin = (name) => lazy(() => admin().then((m) => ({ default: m[name] })));
const AdminLayout = lazyAdmin('AdminLayout');
const Login = lazyAdmin('Login');
const ForgotPassword = lazyAdmin('ForgotPassword');
const ResetPassword = lazyAdmin('ResetPassword');
const Dashboard = lazyAdmin('Dashboard');
const Products = lazyAdmin('Products');
const ProductEditor = lazyAdmin('ProductEditor');
const Categories = lazyAdmin('Categories');
const Content = lazyAdmin('Content');
const Faqs = lazyAdmin('Faqs');
const Account = lazyAdmin('Account');

function AdminRoot() {
  return (
    <AuthProvider>
      <div className="admin-scope">
        <Suspense fallback={<div className="admin-loading" role="status">Loading dashboard…</div>}>
          <Outlet />
        </Suspense>
      </div>
    </AuthProvider>
  );
}

function Root() {
  return (
    <UiProvider>
      <SiteProvider>
        <Outlet />
      </SiteProvider>
    </UiProvider>
  );
}

const routes = [{
  element: <Root />,
  children: [
    {
      element: <Layout />,
      children: [
        { path: '/', element: <Home /> },
        { path: '/collections', element: <Collections /> },
        { path: '/collections/:slug', element: <Collections /> },
        { path: '/product/:slug', element: <ProductPage /> },
        { path: '/about', element: <About /> },
        { path: '/custom-order', element: <CustomOrder /> },
        { path: '/contact', element: <Contact /> },
        { path: '/favorites', element: <Favorites /> },
        { path: '*', element: <NotFound /> },
      ],
    },
    {
      path: '/admin',
      element: <AdminRoot />,
      children: [
        { path: 'login', element: <Login /> },
        { path: 'forgot-password', element: <ForgotPassword /> },
        { path: 'reset-password', element: <ResetPassword /> },
        {
          element: <AdminLayout />,
          children: [
            { index: true, element: <Dashboard /> },
            { path: 'products', element: <Products /> },
            { path: 'products/new', element: <ProductEditor key="new" /> },
            { path: 'products/:id', element: <ProductEditor /> },
            { path: 'categories', element: <Categories /> },
            { path: 'content', element: <Content /> },
            { path: 'faqs', element: <Faqs /> },
            { path: 'account', element: <Account /> },
          ],
        },
      ],
    },
  ],
}];

const router = USE_HASH_ROUTER
  ? createHashRouter(routes)
  : createBrowserRouter(routes, { basename: BASE.replace(/\/$/, '') || '/' });

export default function App() {
  return <RouterProvider router={router} />;
}
