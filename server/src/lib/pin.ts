import { hash, verify } from '@node-rs/argon2'
import { config } from '../config.js'

const options = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
}

export function hashPin(pin: string): Promise<string> {
  return hash(`${pin}${config.pinPepper}`, options)
}

export function verifyPin(pinHash: string, pin: string): Promise<boolean> {
  return verify(pinHash, `${pin}${config.pinPepper}`)
}

export function validPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin)
}
