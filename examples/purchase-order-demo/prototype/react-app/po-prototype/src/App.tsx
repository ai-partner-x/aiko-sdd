import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Plus, ArrowLeft, Trash2, Send, CheckCircle, XCircle, Eye } from 'lucide-react'

type OrderStatus = 'draft' | 'submitted' | 'approved' | 'rejected'

interface OrderItem { name: string; spec: string; qty: number; unitPrice: number }
interface Order { id: string; supplier: string; items: OrderItem[]; totalAmount: number; status: OrderStatus; createdAt: string }

const SAMPLE: Order[] = [
  { id: 'PO-20260519-0001', supplier: '北京物料科技有限公司', items: [{ name: '工业传感器', spec: 'PT100-A', qty: 50, unitPrice: 380 }, { name: '连接线缆', spec: '3m屏蔽线', qty: 100, unitPrice: 68 }], totalAmount: 25800, status: 'draft', createdAt: '2026-05-19 10:30' },
  { id: 'PO-20260518-0003', supplier: '上海精密仪器公司', items: [{ name: '数字万用表', spec: 'DM-200', qty: 30, unitPrice: 4750 }], totalAmount: 142500, status: 'submitted', createdAt: '2026-05-18 14:20' },
  { id: 'PO-20260517-0002', supplier: '深圳电子元器件厂', items: [{ name: '电容', spec: '100uF/25V', qty: 1000, unitPrice: 0.86 }, { name: '电阻', spec: '10K/0805', qty: 5000, unitPrice: 0.15 }], totalAmount: 1610, status: 'approved', createdAt: '2026-05-17 09:15' },
  { id: 'PO-20260516-0001', supplier: '广州办公用品商行', items: [{ name: 'A4纸', spec: '70g/500张', qty: 100, unitPrice: 32 }], totalAmount: 3200, status: 'rejected', createdAt: '2026-05-16 16:45' },
]

const statusVariant: Record<OrderStatus, 'secondary' | 'outline' | 'default' | 'destructive'> = {
  draft: 'secondary', submitted: 'outline', approved: 'default', rejected: 'destructive',
}
const statusLabel: Record<OrderStatus, string> = { draft: '草稿', submitted: '已提交', approved: '已审批', rejected: '已驳回' }

export default function App() {
  const [orders, setOrders] = useState(SAMPLE)
  const [filter, setFilter] = useState<string>('all')
  const [page, setPage] = useState<'list' | 'create' | 'detail'>('list')
  const [selected, setSelected] = useState<Order | null>(null)
  const [toast, setToast] = useState('')

  const show = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2500) }
  const filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter)

  const transition = (id: string, action: string) => {
    const map: Record<string, OrderStatus> = { submit: 'submitted', approve: 'approved', reject: 'rejected' }
    setOrders(p => p.map(o => o.id === id ? { ...o, status: map[action] } : o))
    show(`✓ ${statusLabel[map[action]]}`)
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-6 py-3 flex items-center gap-4 bg-card">
        <h1 className="text-lg font-semibold">采购订单管理</h1>
        <Separator orientation="vertical" className="h-5" />
        <Tabs value={page} onValueChange={v => setPage(v as typeof page)} className="ml-auto">
          <TabsList>
            <TabsTrigger value="list">订单列表</TabsTrigger>
            <TabsTrigger value="create">新建订单</TabsTrigger>
          </TabsList>
        </Tabs>
      </header>

      <main className="max-w-6xl mx-auto p-6">
        {page === 'list' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold tracking-tight">采购订单</h2>
              <Button onClick={() => setPage('create')}><Plus className="w-4 h-4 mr-1" />新建订单</Button>
            </div>

            <div className="flex gap-3">
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="w-40"><SelectValue placeholder="筛选状态" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部状态</SelectItem>
                  <SelectItem value="draft">草稿</SelectItem>
                  <SelectItem value="submitted">已提交</SelectItem>
                  <SelectItem value="approved">已审批</SelectItem>
                  <SelectItem value="rejected">已驳回</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>订单号</TableHead>
                    <TableHead>供应商</TableHead>
                    <TableHead className="text-right">总金额</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>创建时间</TableHead>
                    <TableHead>操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(o => (
                    <TableRow key={o.id}>
                      <TableCell className="font-mono text-sm">{o.id}</TableCell>
                      <TableCell>{o.supplier}</TableCell>
                      <TableCell className="text-right font-medium">¥ {o.totalAmount.toLocaleString()}</TableCell>
                      <TableCell><Badge variant={statusVariant[o.status]}>{statusLabel[o.status]}</Badge></TableCell>
                      <TableCell className="text-muted-foreground text-sm">{o.createdAt}</TableCell>
                      <TableCell className="space-x-1">
                        <Button size="sm" variant="ghost" onClick={() => { setSelected(o); setPage('detail') }}><Eye className="w-3 h-3" /></Button>
                        {o.status === 'draft' && <>
                          <Button size="sm" variant="outline" onClick={() => transition(o.id, 'submit')}><Send className="w-3 h-3" /></Button>
                          <Button size="sm" variant="destructive" onClick={() => { setOrders(p => p.filter(x => x.id !== o.id)); show('✓ 已删除') }}><Trash2 className="w-3 h-3" /></Button>
                        </>}
                        {o.status === 'submitted' && <>
                          <Button size="sm" variant="default" onClick={() => transition(o.id, 'approve')}><CheckCircle className="w-3 h-3" /></Button>
                          <Button size="sm" variant="destructive" onClick={() => transition(o.id, 'reject')}><XCircle className="w-3 h-3" /></Button>
                        </>}
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">暂无采购订单</TableCell></TableRow>}
                </TableBody>
              </Table>
            </Card>
          </div>
        )}

        {page === 'create' && (
          <div className="space-y-4 max-w-2xl">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setPage('list')}><ArrowLeft className="w-4 h-4 mr-1" />返回</Button>
              <h2 className="text-2xl font-bold">新建采购订单</h2>
            </div>
            <Card>
              <CardContent className="pt-6 space-y-4">
                <div className="space-y-2">
                  <Label>供应商名称 *</Label>
                  <Input placeholder="输入供应商名称" defaultValue="新供应商" />
                </div>
                <div className="space-y-2">
                  <Label>物料明细 *</Label>
                  <Table>
                    <TableHeader><TableRow><TableHead>物料</TableHead><TableHead>规格</TableHead><TableHead>数量</TableHead><TableHead>单价</TableHead><TableHead>小计</TableHead></TableRow></TableHeader>
                    <TableBody>
                      <TableRow><TableCell><Input defaultValue="测试物料" className="h-8" /></TableCell><TableCell><Input defaultValue="型号A" className="h-8" /></TableCell><TableCell><Input type="number" defaultValue={10} className="h-8 w-20" /></TableCell><TableCell><Input type="number" defaultValue={100} className="h-8 w-24" /></TableCell><TableCell className="font-medium">¥ 1,000</TableCell></TableRow>
                    </TableBody>
                  </Table>
                  <Button variant="outline" size="sm"><Plus className="w-3 h-3 mr-1" />添加一行</Button>
                </div>
                <Separator />
                <div className="flex justify-between items-center">
                  <span className="text-xl font-bold">总金额: ¥ 1,000</span>
                  <Button onClick={() => { show('✓ 订单已保存为草稿'); setTimeout(() => setPage('list'), 800) }}>保存为草稿</Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {page === 'detail' && selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setPage('list')}><ArrowLeft className="w-4 h-4 mr-1" />返回</Button>
              <h2 className="text-2xl font-bold">订单详情</h2>
            </div>
            <Card>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="font-mono">{selected.id}</CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">{selected.supplier}</p>
                  </div>
                  <Badge variant={statusVariant[selected.status]} className="text-sm">{statusLabel[selected.status]}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-3xl font-bold text-primary">¥ {selected.totalAmount.toLocaleString()}</div>
                <Separator />
                <Table>
                  <TableHeader><TableRow><TableHead>物料</TableHead><TableHead>规格</TableHead><TableHead className="text-right">数量</TableHead><TableHead className="text-right">单价</TableHead><TableHead className="text-right">小计</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {selected.items.map((item, i) => (
                      <TableRow key={i}><TableCell>{item.name}</TableCell><TableCell>{item.spec}</TableCell><TableCell className="text-right">{item.qty}</TableCell><TableCell className="text-right">¥ {item.unitPrice}</TableCell><TableCell className="text-right font-medium">¥ {(item.qty * item.unitPrice).toLocaleString()}</TableCell></TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Separator />
                <div className="flex gap-2">
                  {selected.status === 'draft' && <>
                    <Button onClick={() => { transition(selected.id, 'submit'); setPage('list') }}><Send className="w-4 h-4 mr-1" />提交审批</Button>
                    <Button variant="destructive" onClick={() => { setOrders(p => p.filter(x => x.id !== selected.id)); setPage('list'); show('✓ 已删除') }}><Trash2 className="w-4 h-4 mr-1" />删除</Button>
                  </>}
                  {selected.status === 'submitted' && <>
                    <Button onClick={() => { transition(selected.id, 'approve'); setPage('list') }}><CheckCircle className="w-4 h-4 mr-1" />审批通过</Button>
                    <Button variant="destructive" onClick={() => { transition(selected.id, 'reject'); setPage('list') }}><XCircle className="w-4 h-4 mr-1" />驳回</Button>
                  </>}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>

      {toast && <div className="fixed bottom-6 right-6 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm shadow-lg">{toast}</div>}
    </div>
  )
}
