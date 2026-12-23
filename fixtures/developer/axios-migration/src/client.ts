import axios, { CancelToken, isCancel } from "axios";

export async function fetchWithLegacyCancel(url: string) {
  const source = axios.CancelToken.source();
  return axios.get(url, { cancelToken: source.token });
}

export async function fetchWithNamedCancel(url: string) {
  const source = CancelToken.source();
  const token = new CancelToken(() => {});
  return axios.get(url, { cancelToken: token ?? source.token });
}

export async function postJsonWithSignal(url: string, body: unknown) {
  const controller = new AbortController();
  return axios.post(url, body, { signal: controller.signal });
}

export function checkCanceled(error: unknown) {
  return isCancel(error);
}
