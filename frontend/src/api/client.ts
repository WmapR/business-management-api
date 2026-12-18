import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
})


type UnauthorizedHandler = (token: string) => void

let unauthorizedHandler: UnauthorizedHandler | null = null


export function setUnauthorizedHandler(
  handler: UnauthorizedHandler | null,
) {
  unauthorizedHandler = handler
}


api.interceptors.response.use(

  response => response,

  error => {

    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401
    ) {

      const authorization =
        error.config?.headers?.get('Authorization')

      if (
        typeof authorization === 'string' &&
        authorization.startsWith('Bearer ')
      ) {

        const token = authorization.slice(7)

        unauthorizedHandler?.(token)
      }
    }

    return Promise.reject(error)
  },
)


export default api