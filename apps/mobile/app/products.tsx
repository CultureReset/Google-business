import { Redirect } from 'expo-router';

/** More links to /products; the shared catalogue screen renders it. */
export default function Products() {
  return <Redirect href={{ pathname: '/catalogue', params: { kind: 'products' } }} />;
}
