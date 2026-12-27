import {ListItem, Page, VerticalList} from '@wearables-ui-toolkit/mrbd';
import {ORDERS, TEE_NAME, TEES} from '../settings';
import {useApp} from '../state';

export function TeeScreen() {
  const {settings, update} = useApp();
  return (
    <Page headerText="Tee" enableSystemBarInset={false}>
      <VerticalList insetForHeader ariaLabel="Tee di partenza">
        {TEES.map(tee => (
          <ListItem key={tee} title={TEE_NAME[tee]} showRadioButton checked={settings.tee === tee} onCheckedChange={() => update({tee})} />
        ))}
      </VerticalList>
    </Page>
  );
}
export function OrderScreen() {
  const {settings, update} = useApp();
  return (
    <Page headerText="Ordine" enableSystemBarInset={false}>
      <VerticalList insetForHeader ariaLabel="Ordine di gioco">
        {ORDERS.map(([order, name]) => (
          <ListItem key={order} title={name} showRadioButton checked={settings.order === order} onCheckedChange={() => update({order})} />
        ))}
      </VerticalList>
    </Page>
  );
}
