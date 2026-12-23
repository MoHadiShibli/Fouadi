// A link to a page that does not exist opens Home, in place of the router's own page in English.

import { Redirect } from 'expo-router';

export default function NotFound() {
  return <Redirect href="/" />;
}
