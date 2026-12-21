import {test,expect} from '@playwright/test'
test('record, export, delete',async({page})=>{
 await page.goto('/')
 await page.getByRole('button',{name:'Record',exact:true}).click()
 await page.waitForTimeout(6000)
 await page.getByRole('button',{name:'Stop and save'}).click()
 await expect(page.locator('article')).toHaveCount(1)
 for(const name of ['Motion JSON','Export trimmed','Export annotated']){const d=page.waitForEvent('download');await page.getByRole('button',{name}).click();await d}
 page.on('dialog',d=>d.accept())
 await page.getByRole('button',{name:'Delete',exact:true}).click()
 await expect(page.locator('article')).toHaveCount(0)
})
