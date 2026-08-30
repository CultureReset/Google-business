import { Redirect } from 'expo-router';

export default function Menu() {
  return <Redirect href={{ pathname: '/catalogue', params: { kind: 'menu' } }} />;
}
