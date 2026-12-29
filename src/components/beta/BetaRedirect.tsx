import { Navigate, useLocation } from "react-router-dom";

// /beta/xxx (liens envoyés pendant la phase de test) → /xxx
const BetaRedirect = () => {
  const { pathname, search, hash } = useLocation();
  const target = pathname.replace(/^\/beta(?=\/|$)/, "") || "/";
  return <Navigate to={`${target}${search}${hash}`} replace />;
};

export default BetaRedirect;
