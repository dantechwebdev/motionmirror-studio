import {expect,test} from 'vitest'
import {coverage,toCsv,extension,headAngles,keyframes,tracks,type Frame,type Point} from './motion'

const point=(x:number):Point=>({x,y:0.5,z:0,visibility:1})
const hand=(x:number)=>Array.from({length:21},()=>point(x))
const f:Frame[]=[{t:0,face:[],pose:[[point(.5)]],hands:[]}]

test('coverage reports detected frame percentages',()=>expect(coverage(f)).toEqual({face:0,pose:100,hands:0}))
test('CSV exports landmark rows',()=>expect(toCsv(f).split('\n')[1]).toBe('0,pose,0,0,0.5,0.5,0,1'))
test('never mislabels webm',()=>expect(extension('video/webm;codecs=vp9')).toBe('webm'))
test('level head has zero yaw',()=>expect(headAngles([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])?.yaw).toBeCloseTo(0))
test('no keyframes without movement',()=>expect(keyframes(f)).toEqual([]))
test('hand tracks do not reuse the same previous hand',()=>{
 const frames:Frame[]=[
  {t:0,face:[],pose:[],hands:[hand(.1),hand(.9)]},
  {t:1000,face:[],pose:[],hands:[hand(.11),hand(.12)]}
 ]
 expect(tracks(frames)['Hand gestures'][1]).toBeCloseTo(.78)
})
test('hand motion is null without a previous frame',()=>expect(tracks([{t:0,face:[],pose:[],hands:[hand(.5)]}])['Hand gestures'][0]).toBeNull())
