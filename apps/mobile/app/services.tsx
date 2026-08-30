import { Redirect } from 'expo-router';

export default function Services() {
  return <Redirect href={{ pathname: '/catalogue', params: { kind: 'services' } }} />;
}
