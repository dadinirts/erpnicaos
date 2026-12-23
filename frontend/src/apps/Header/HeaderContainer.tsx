import { useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar, Dropdown, Layout } from 'antd';
import { LogoutOutlined, ToolOutlined, UserOutlined } from '@ant-design/icons';
import { selectCurrentAdmin } from '@/redux/auth/selectors';
import { FILE_BASE_URL } from '@/config/serverApiConfig';
import useLanguage from '@/locale/useLanguage';

export default function HeaderContent() {
  const currentAdmin: any = useSelector(selectCurrentAdmin);
  const { Header } = Layout;
  const translate = useLanguage();

  const ProfileDropdown = (_props?: any) => {
    const navigate = useNavigate();
    return (
      <div className="profileDropdown" onClick={() => navigate('/profile')}>
        <Avatar
          size="large"
          className="last"
          src={
            currentAdmin?.photo
              ? /^https?:\/\//i.test(currentAdmin.photo)
                ? currentAdmin.photo
                : FILE_BASE_URL + currentAdmin.photo
              : undefined
          }
          style={{
            color: '#0052A5',
            backgroundColor: currentAdmin?.photo ? 'none' : '#E6F0FA',
            boxShadow: 'rgba(0, 82, 165, 0.2) 0px 0px 6px 1px',
          }}
        >
          {currentAdmin?.name?.charAt(0)?.toUpperCase()}
        </Avatar>
        <div className="profileDropdownInfo">
          <p>
            {currentAdmin?.name} {currentAdmin?.surname}
          </p>
          <p>{currentAdmin?.email}</p>
        </div>
      </div>
    );
  };

  const items = [
    {
      label: <ProfileDropdown className="headerDropDownMenu" />,
      key: 'ProfileDropdown',
    },
    {
      type: 'divider',
    },
    {
      icon: <UserOutlined />,
      key: 'settingProfile',
      label: <Link to={'/profile'}>{translate('profile_settings')}</Link>,
    },
    {
      icon: <ToolOutlined />,
      key: 'settingApp',
      label: <Link to={'/settings'}>{translate('app_settings')}</Link>,
    },
    {
      type: 'divider',
    },
    {
      icon: <LogoutOutlined />,
      key: 'logout',
      label: <Link to={'/logout'}>{translate('logout')}</Link>,
    },
  ];

  return (
    <Header
      style={{
        padding: '20px',
        background: '#ffffff',
        display: 'flex',
        flexDirection: 'row-reverse',
        justifyContent: 'flex-start',
        gap: '15px',
      }}
    >
      <Dropdown
        menu={{
          items: items as any,
        }}
        trigger={['click']}
        placement="bottomRight"
      >
        <Avatar
          className="last"
          src={
            currentAdmin?.photo
              ? /^https?:\/\//i.test(currentAdmin.photo)
                ? currentAdmin.photo
                : FILE_BASE_URL + currentAdmin.photo
              : undefined
          }
          style={{
            color: '#0052A5',
            backgroundColor: currentAdmin?.photo ? 'none' : '#E6F0FA',
            boxShadow: 'rgba(0, 82, 165, 0.2) 0px 0px 10px 2px',
            float: 'right',
            cursor: 'pointer',
          }}
          size="large"
        >
          {currentAdmin?.name?.charAt(0)?.toUpperCase()}
        </Avatar>
      </Dropdown>
    </Header>
  );
}
