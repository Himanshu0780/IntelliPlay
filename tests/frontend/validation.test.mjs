import assert from 'node:assert/strict'
import { test } from 'node:test'
import { passwordProblem } from '../../frontend/src/utils/validation.js'

test('accepts an ordinary password', () => {
  assert.equal(passwordProblem('correct-horse-battery'), null)
})

test('rejects fewer than 8 characters', () => {
  assert.match(passwordProblem('short'), /at least 8/)
})

test('8 characters is enough, 7 is not', () => {
  assert.equal(passwordProblem('a'.repeat(8)), null)
  assert.ok(passwordProblem('a'.repeat(7)))
})

test('72 bytes is the most bcrypt can use — 72 passes, 73 does not', () => {
  assert.equal(passwordProblem('a'.repeat(72)), null)
  assert.match(passwordProblem('a'.repeat(73)), /72 bytes/)
})

test('the limit is bytes, not characters: 40 accented letters is 80 bytes', () => {
  assert.match(passwordProblem('é'.repeat(40)), /72 bytes/)
})

test('a multi-byte password that fits is accepted', () => {
  assert.equal(passwordProblem('é'.repeat(8)), null) // 8 characters, 16 bytes
})

test('counts characters the way the server does: an emoji is one, not two', () => {
  // String.length says 8, but this is only 4 characters — the server would reject it.
  assert.equal('😀'.repeat(4).length, 8)
  assert.match(passwordProblem('😀'.repeat(4)), /at least 8/)
})
