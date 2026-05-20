import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import RolesList from './pages/RolesList';
import RolePlans from './pages/RolePlans';
import LMS from './pages/LMS';
import './styles.css';

export default function App() {
  return (
    <BrowserRouter>
      <nav className="top-nav">
        <div className="nav-inner">
          <span className="nav-brand">Vidda Compliance</span>
          <div className="nav-links">
            <NavLink to="/" end className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              Roles
            </NavLink>
            <NavLink to="/lms" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              LMS
            </NavLink>
          </div>
        </div>
      </nav>
      <Routes>
        <Route path="/" element={<RolesList />} />
        <Route path="/roles/:id/plans" element={<RolePlans />} />
        <Route path="/lms" element={<LMS />} />
      </Routes>
    </BrowserRouter>
  );
}
