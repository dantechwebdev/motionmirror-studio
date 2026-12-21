import {expect,test} from 'vitest'
import {coverage,toCsv,extension} from './motion'
const f=[{t:0,face:[],pose:[[{x:.5,y:.5,z:0,visibility:1}]],hands:[]}]
test('coverage',()=>expect(coverage(f)).toEqual({face:0,pose:100,hands:0}))
test('csv',()=>expect(toCsv(f).split('\n')[1]).toBe('0,pose,0,0,0.5,0.5,0,1'))
test('never mislabels webm',()=>expect(extension('video/webm;codecs=vp9')).toBe('webm'))
import {headAngles,keyframes} from './motion'
test('level head',()=>expect(headAngles([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])?.yaw).toBeCloseTo(0))
test('no keyframes without movement',()=>expect(keyframes(f)).toEqual([]))
