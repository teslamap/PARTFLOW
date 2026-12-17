import React from 'react';
import {createRoot} from 'react-dom/client';
import App from '../src/partflow';
import MobileCustomer from '../src/mobile-customer';
import '../src/globals.css';
const mobile=new URLSearchParams(location.search).has('mobile');
if(mobile)document.documentElement.dataset.role='mobile-customer';
createRoot(document.getElementById('root')!).render(mobile?<MobileCustomer testFixture/>:<App initialRole="customer" initialDemo/>);
