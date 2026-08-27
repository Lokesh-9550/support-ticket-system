import { Link } from 'react-router-dom';
import './NotFound.css';
import BrandMark from '../components/BrandMark';
import { IconArrowLeft } from '../components/icons';

export default function NotFound() {
  return (
    <div className="notfound">
      <div className="notfound__inner">
        <BrandMark size={44} />
        <p className="notfound__code mono">404</p>
        <h1 className="notfound__title">This page wandered off</h1>
        <p className="notfound__desc">
          The page you’re looking for doesn’t exist, or may have been moved.
          Let’s get you back to your tickets.
        </p>
        <Link to="/dashboard" className="btn btn-primary btn-lg">
          <IconArrowLeft size={16} />
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
