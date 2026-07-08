--
-- PostgreSQL database dump
--

\restrict eiByDr2xUU1BVlcxMTOcDOmCf63IU3IK4wxh9WFQTyPtVUtXKEy1aJFZuTMXKyV

-- Dumped from database version 17.7 (Debian 17.7-3.pgdg12+1)
-- Dumped by pg_dump version 17.7 (Debian 17.7-3.pgdg12+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: location_categories; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.location_categories (
    id integer NOT NULL,
    title jsonb DEFAULT '{"en": "", "ja": "", "ko": ""}'::jsonb NOT NULL,
    descript jsonb DEFAULT '{"en": "", "ja": "", "ko": ""}'::jsonb,
    slug character varying NOT NULL,
    full_path character varying,
    parent_id integer,
    "order" numeric DEFAULT 0,
    is_active boolean,
    icon character varying,
    updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    created_at timestamp(3) with time zone DEFAULT now() NOT NULL,
    kind public.enum_location_categories_kind DEFAULT 'area'::public.enum_location_categories_kind NOT NULL,
    level numeric DEFAULT 0 NOT NULL
);


ALTER TABLE public.location_categories OWNER TO postgres;

--
-- Name: location_categories_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.location_categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.location_categories_id_seq OWNER TO postgres;

--
-- Name: location_categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.location_categories_id_seq OWNED BY public.location_categories.id;


--
-- Name: location_categories id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.location_categories ALTER COLUMN id SET DEFAULT nextval('public.location_categories_id_seq'::regclass);


--
-- Data for Name: location_categories; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.location_categories (id, title, descript, slug, full_path, parent_id, "order", is_active, icon, updated_at, created_at, kind, level) FROM stdin;
2	{"en": "Japan", "ja": "日本", "ko": "일본"}	{"en": "", "ja": "", "ko": ""}	location_japan	location/japan	1	11	t		2026-07-08 09:54:44.971+00	2026-06-13 08:18:11.084+00	country	1
3	{"en": "Hokkaido", "ja": "北海道", "ko": "홋카이도"}	{"en": "", "ja": "", "ko": ""}	location_japan_hokkaido	location/japan/hokkaido	2	12	f		2026-07-08 09:54:45.044+00	2026-06-13 08:18:11.088+00	prefecture	2
18	{"en": "Toyama", "ja": "富山", "ko": "도야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_toyama	location/japan/toyama	2	27	f		2026-07-08 09:54:45.307+00	2026-06-13 08:18:11.162+00	prefecture	2
81	{"en": "Kokuraminami", "ja": "小倉南", "ko": "고쿠라미나미"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_kitakyushu_kokuraminami	location/japan/fukuoka/kitakyushu/kokuraminami	50	55	f		2026-07-08 09:54:46.502+00	2026-06-13 08:18:11.292+00	ward	4
50	{"en": "Kitakyushu", "ja": "北九州", "ko": "기타큐슈"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_kitakyushu	location/japan/fukuoka/kitakyushu	42	52	f		2026-07-08 09:54:46.122+00	2026-06-13 08:18:11.227+00	city	3
52	{"en": "Omuta", "ja": "大牟田", "ko": "오무타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_omuta	location/japan/fukuoka/omuta	42	430	f		2026-07-08 09:54:46.146+00	2026-06-13 08:18:11.23+00	city	3
53	{"en": "Kurume", "ja": "久留米", "ko": "구루메"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_kurume	location/japan/fukuoka/kurume	42	431	f		2026-07-08 09:54:46.16+00	2026-06-13 08:18:11.232+00	city	3
54	{"en": "Nogata", "ja": "直方", "ko": "노가타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_nogata	location/japan/fukuoka/nogata	42	432	f		2026-07-08 09:54:46.169+00	2026-06-13 08:18:11.235+00	city	3
55	{"en": "Iizuka", "ja": "飯塚", "ko": "이즈카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_iizuka	location/japan/fukuoka/iizuka	42	433	f		2026-07-08 09:54:46.177+00	2026-06-13 08:18:11.237+00	city	3
56	{"en": "Tagawa", "ja": "田川", "ko": "다가와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_tagawa	location/japan/fukuoka/tagawa	42	434	f		2026-07-08 09:54:46.186+00	2026-06-13 08:18:11.243+00	city	3
4	{"en": "Aomori", "ja": "青森", "ko": "아오모리"}	{"en": "", "ja": "", "ko": ""}	location_japan_aomori	location/japan/aomori	2	13	f		2026-07-08 09:54:45.073+00	2026-06-13 08:18:11.092+00	prefecture	2
5	{"en": "Iwate", "ja": "岩手", "ko": "이와테"}	{"en": "", "ja": "", "ko": ""}	location_japan_iwate	location/japan/iwate	2	14	f		2026-07-08 09:54:45.094+00	2026-06-13 08:18:11.099+00	prefecture	2
70	{"en": "Koga", "ja": "古賀", "ko": "고가"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_koga	location/japan/fukuoka/koga	42	448	f		2026-07-08 09:54:46.39+00	2026-06-13 08:18:11.271+00	city	3
71	{"en": "Fukutsu", "ja": "福津", "ko": "후쿠쓰"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukutsu	location/japan/fukuoka/fukutsu	42	449	f		2026-07-08 09:54:46.4+00	2026-06-13 08:18:11.274+00	city	3
72	{"en": "Ukiha", "ja": "うきは", "ko": "우키하"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_ukiha	location/japan/fukuoka/ukiha	42	450	f		2026-07-08 09:54:46.415+00	2026-06-13 08:18:11.276+00	city	3
74	{"en": "Kama", "ja": "嘉麻", "ko": "가마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_kama	location/japan/fukuoka/kama	42	452	f		2026-07-08 09:54:46.438+00	2026-06-13 08:18:11.279+00	city	3
40	{"en": "Ehime", "ja": "愛媛", "ko": "에히메"}	{"en": "", "ja": "", "ko": ""}	location_japan_ehime	location/japan/ehime	2	49	f		2026-07-08 09:54:45.908+00	2026-06-13 08:18:11.206+00	prefecture	2
43	{"en": "Saga", "ja": "佐賀", "ko": "사가"}	{"en": "", "ja": "", "ko": ""}	location_japan_saga	location/japan/saga	2	457	f		2026-07-08 09:54:45.932+00	2026-06-13 08:18:11.214+00	prefecture	2
45	{"en": "Kumamoto", "ja": "熊本", "ko": "구마모토"}	{"en": "", "ja": "", "ko": ""}	location_japan_kumamoto	location/japan/kumamoto	2	459	f		2026-07-08 09:54:46.047+00	2026-06-13 08:18:11.218+00	prefecture	2
46	{"en": "Oita", "ja": "大分", "ko": "오이타"}	{"en": "", "ja": "", "ko": ""}	location_japan_oita	location/japan/oita	2	460	f		2026-07-08 09:54:46.074+00	2026-06-13 08:18:11.219+00	prefecture	2
47	{"en": "Miyazaki", "ja": "宮崎", "ko": "미야자키"}	{"en": "", "ja": "", "ko": ""}	location_japan_miyazaki	location/japan/miyazaki	2	461	f		2026-07-08 09:54:46.092+00	2026-06-13 08:18:11.221+00	prefecture	2
48	{"en": "Kagoshima", "ja": "鹿児島", "ko": "가고시마"}	{"en": "", "ja": "", "ko": ""}	location_japan_kagoshima	location/japan/kagoshima	2	462	f		2026-07-08 09:54:46.102+00	2026-06-13 08:18:11.223+00	prefecture	2
49	{"en": "Okinawa", "ja": "沖縄", "ko": "오키나와"}	{"en": "", "ja": "", "ko": ""}	location_japan_okinawa	location/japan/okinawa	2	463	f		2026-07-08 09:54:46.11+00	2026-06-13 08:18:11.225+00	prefecture	2
75	{"en": "Asakura", "ja": "朝倉", "ko": "아사쿠라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_asakura	location/japan/fukuoka/asakura	42	453	f		2026-07-08 09:54:46.448+00	2026-06-13 08:18:11.281+00	city	3
76	{"en": "Miyama", "ja": "みやま", "ko": "미야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_miyama	location/japan/fukuoka/miyama	42	454	f		2026-07-08 09:54:46.456+00	2026-06-13 08:18:11.283+00	city	3
77	{"en": "Itoshima", "ja": "糸島", "ko": "이토시마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_itoshima	location/japan/fukuoka/itoshima	42	455	f		2026-07-08 09:54:46.466+00	2026-06-13 08:18:11.285+00	city	3
7	{"en": "Akita", "ja": "秋田", "ko": "아키타"}	{"en": "", "ja": "", "ko": ""}	location_japan_akita	location/japan/akita	2	16	f		2026-07-08 09:54:45.129+00	2026-06-13 08:18:11.116+00	prefecture	2
79	{"en": "Moji", "ja": "門司", "ko": "모지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_kitakyushu_moji	location/japan/fukuoka/kitakyushu/moji	50	53	f		2026-07-08 09:54:46.483+00	2026-06-13 08:18:11.288+00	ward	4
80	{"en": "Kokurakita", "ja": "小倉北", "ko": "고쿠라키타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_kitakyushu_kokurakita	location/japan/fukuoka/kitakyushu/kokurakita	50	54	f		2026-07-08 09:54:46.493+00	2026-06-13 08:18:11.29+00	ward	4
82	{"en": "Wakamatsu", "ja": "若松", "ko": "와카마쓰"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_kitakyushu_wakamatsu	location/japan/fukuoka/kitakyushu/wakamatsu	50	56	f		2026-07-08 09:54:46.513+00	2026-06-13 08:18:11.294+00	ward	4
83	{"en": "Yahatahigashi", "ja": "八幡東", "ko": "야하타히가시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_kitakyushu_yahatahigashi	location/japan/fukuoka/kitakyushu/yahatahigashi	50	57	f		2026-07-08 09:54:46.521+00	2026-06-13 08:18:11.295+00	ward	4
84	{"en": "Yahatanishi", "ja": "八幡西", "ko": "야하타니시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_kitakyushu_yahatanishi	location/japan/fukuoka/kitakyushu/yahatanishi	50	58	f		2026-07-08 09:54:46.533+00	2026-06-13 08:18:11.297+00	ward	4
85	{"en": "Tobata", "ja": "戸畑", "ko": "도바타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_kitakyushu_tobata	location/japan/fukuoka/kitakyushu/tobata	50	59	f		2026-07-08 09:54:46.546+00	2026-06-13 08:18:11.299+00	ward	4
1	{"en": "Location", "ja": "エリア", "ko": "위치"}	{"en": "", "ja": "", "ko": ""}	location	location	\N	10	t		2026-07-08 09:54:44.947+00	2026-06-13 08:18:11.078+00	root	0
13	{"en": "Saitama", "ja": "埼玉", "ko": "사이타마"}	{"en": "", "ja": "", "ko": ""}	location_japan_saitama	location/japan/saitama	2	22	f		2026-07-08 09:54:45.217+00	2026-06-13 08:18:11.142+00	prefecture	2
181	{"en": "Takeshita", "ja": "竹下", "ko": "다케시타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_takeshita	location/japan/fukuoka/fukuoka/hakata/takeshita	87	151	t		2026-07-08 09:54:47.506+00	2026-06-13 08:18:11.476+00	district	5
15	{"en": "Tokyo", "ja": "東京", "ko": "도쿄"}	{"en": "", "ja": "", "ko": ""}	location_japan_tokyo	location/japan/tokyo	2	24	f		2026-07-08 09:54:45.248+00	2026-06-13 08:18:11.147+00	prefecture	2
17	{"en": "Niigata", "ja": "新潟", "ko": "니이가타"}	{"en": "", "ja": "", "ko": ""}	location_japan_niigata	location/japan/niigata	2	26	f		2026-07-08 09:54:45.286+00	2026-06-13 08:18:11.159+00	prefecture	2
19	{"en": "Ishikawa", "ja": "石川", "ko": "이시카와"}	{"en": "", "ja": "", "ko": ""}	location_japan_ishikawa	location/japan/ishikawa	2	28	f		2026-07-08 09:54:45.472+00	2026-06-13 08:18:11.165+00	prefecture	2
22	{"en": "Nagano", "ja": "長野", "ko": "나가노"}	{"en": "", "ja": "", "ko": ""}	location_japan_nagano	location/japan/nagano	2	31	f		2026-07-08 09:54:45.569+00	2026-06-13 08:18:11.17+00	prefecture	2
24	{"en": "Shizuoka", "ja": "静岡", "ko": "시즈오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_shizuoka	location/japan/shizuoka	2	33	f		2026-07-08 09:54:45.778+00	2026-06-13 08:18:11.175+00	prefecture	2
230	{"en": "Ohori", "ja": "大濠", "ko": "오호리"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_ohori	location/japan/fukuoka/fukuoka/chuo/ohori	88	201	t		2026-07-08 09:54:47.733+00	2026-06-13 08:18:11.562+00	district	5
26	{"en": "Mie", "ja": "三重", "ko": "미에"}	{"en": "", "ja": "", "ko": ""}	location_japan_mie	location/japan/mie	2	35	f		2026-07-08 09:54:45.796+00	2026-06-13 08:18:11.178+00	prefecture	2
8	{"en": "Yamagata", "ja": "山形", "ko": "야마가타"}	{"en": "", "ja": "", "ko": ""}	location_japan_yamagata	location/japan/yamagata	2	17	f		2026-07-08 09:54:45.145+00	2026-06-13 08:18:11.122+00	prefecture	2
27	{"en": "Shiga", "ja": "滋賀", "ko": "시가"}	{"en": "", "ja": "", "ko": ""}	location_japan_shiga	location/japan/shiga	2	36	f		2026-07-08 09:54:45.803+00	2026-06-13 08:18:11.18+00	prefecture	2
41	{"en": "Kochi", "ja": "高知", "ko": "고치"}	{"en": "", "ja": "", "ko": ""}	location_japan_kochi	location/japan/kochi	2	50	f		2026-07-08 09:54:45.916+00	2026-06-13 08:18:11.209+00	prefecture	2
73	{"en": "Miyawaka", "ja": "宮若", "ko": "미야와카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_miyawaka	location/japan/fukuoka/miyawaka	42	451	f		2026-07-08 09:54:46.429+00	2026-06-13 08:18:11.278+00	city	3
78	{"en": "Nakagawa", "ja": "那珂川", "ko": "나카가와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_nakagawa	location/japan/fukuoka/nakagawa	42	456	f		2026-07-08 09:54:46.475+00	2026-06-13 08:18:11.287+00	city	3
6	{"en": "Miyagi", "ja": "宮城", "ko": "미야기"}	{"en": "", "ja": "", "ko": ""}	location_japan_miyagi	location/japan/miyagi	2	15	f		2026-07-08 09:54:45.112+00	2026-06-13 08:18:11.109+00	prefecture	2
9	{"en": "Fukushima", "ja": "福島", "ko": "후쿠시마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukushima	location/japan/fukushima	2	18	f		2026-07-08 09:54:45.162+00	2026-06-13 08:18:11.128+00	prefecture	2
10	{"en": "Ibaraki", "ja": "茨城", "ko": "이바라키"}	{"en": "", "ja": "", "ko": ""}	location_japan_ibaraki	location/japan/ibaraki	2	19	f		2026-07-08 09:54:45.176+00	2026-06-13 08:18:11.132+00	prefecture	2
11	{"en": "Tochigi", "ja": "栃木", "ko": "도치기"}	{"en": "", "ja": "", "ko": ""}	location_japan_tochigi	location/japan/tochigi	2	20	f		2026-07-08 09:54:45.19+00	2026-06-13 08:18:11.137+00	prefecture	2
12	{"en": "Gunma", "ja": "群馬", "ko": "군마"}	{"en": "", "ja": "", "ko": ""}	location_japan_gunma	location/japan/gunma	2	21	f		2026-07-08 09:54:45.203+00	2026-06-13 08:18:11.139+00	prefecture	2
14	{"en": "Chiba", "ja": "千葉", "ko": "치바"}	{"en": "", "ja": "", "ko": ""}	location_japan_chiba	location/japan/chiba	2	23	f		2026-07-08 09:54:45.233+00	2026-06-13 08:18:11.145+00	prefecture	2
16	{"en": "Kanagawa", "ja": "神奈川", "ko": "가나가와"}	{"en": "", "ja": "", "ko": ""}	location_japan_kanagawa	location/japan/kanagawa	2	25	f		2026-07-08 09:54:45.267+00	2026-06-13 08:18:11.155+00	prefecture	2
28	{"en": "Kyoto", "ja": "京都", "ko": "교토"}	{"en": "", "ja": "", "ko": ""}	location_japan_kyoto	location/japan/kyoto	2	37	f		2026-07-08 09:54:45.81+00	2026-06-13 08:18:11.182+00	prefecture	2
29	{"en": "Osaka", "ja": "大阪", "ko": "오사카"}	{"en": "", "ja": "", "ko": ""}	location_japan_osaka	location/japan/osaka	2	38	f		2026-07-08 09:54:45.818+00	2026-06-13 08:18:11.184+00	prefecture	2
30	{"en": "Hyogo", "ja": "兵庫", "ko": "효고"}	{"en": "", "ja": "", "ko": ""}	location_japan_hyogo	location/japan/hyogo	2	39	f		2026-07-08 09:54:45.827+00	2026-06-13 08:18:11.186+00	prefecture	2
20	{"en": "Fukui", "ja": "福井", "ko": "후쿠이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukui	location/japan/fukui	2	29	f		2026-07-08 09:54:45.512+00	2026-06-13 08:18:11.167+00	prefecture	2
21	{"en": "Yamanashi", "ja": "山梨", "ko": "야마나시"}	{"en": "", "ja": "", "ko": ""}	location_japan_yamanashi	location/japan/yamanashi	2	30	f		2026-07-08 09:54:45.536+00	2026-06-13 08:18:11.168+00	prefecture	2
23	{"en": "Gifu", "ja": "岐阜", "ko": "기후"}	{"en": "", "ja": "", "ko": ""}	location_japan_gifu	location/japan/gifu	2	32	f		2026-07-08 09:54:45.769+00	2026-06-13 08:18:11.173+00	prefecture	2
25	{"en": "Aichi", "ja": "愛知", "ko": "아이치"}	{"en": "", "ja": "", "ko": ""}	location_japan_aichi	location/japan/aichi	2	34	f		2026-07-08 09:54:45.787+00	2026-06-13 08:18:11.177+00	prefecture	2
44	{"en": "Nagasaki", "ja": "長崎", "ko": "나가사키"}	{"en": "", "ja": "", "ko": ""}	location_japan_nagasaki	location/japan/nagasaki	2	458	f		2026-07-08 09:54:45.968+00	2026-06-13 08:18:11.216+00	prefecture	2
38	{"en": "Tokushima", "ja": "徳島", "ko": "도쿠시마"}	{"en": "", "ja": "", "ko": ""}	location_japan_tokushima	location/japan/tokushima	2	47	f		2026-07-08 09:54:45.892+00	2026-06-13 08:18:11.202+00	prefecture	2
39	{"en": "Kagawa", "ja": "香川", "ko": "가가와"}	{"en": "", "ja": "", "ko": ""}	location_japan_kagawa	location/japan/kagawa	2	48	f		2026-07-08 09:54:45.901+00	2026-06-13 08:18:11.204+00	prefecture	2
57	{"en": "Yanagawa", "ja": "柳川", "ko": "야나가와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_yanagawa	location/japan/fukuoka/yanagawa	42	435	f		2026-07-08 09:54:46.195+00	2026-06-13 08:18:11.245+00	city	3
58	{"en": "Yame", "ja": "八女", "ko": "야메"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_yame	location/japan/fukuoka/yame	42	436	f		2026-07-08 09:54:46.21+00	2026-06-13 08:18:11.246+00	city	3
59	{"en": "Chikugo", "ja": "筑後", "ko": "지쿠고"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_chikugo	location/japan/fukuoka/chikugo	42	437	f		2026-07-08 09:54:46.226+00	2026-06-13 08:18:11.249+00	city	3
60	{"en": "Okawa", "ja": "大川", "ko": "오카와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_okawa	location/japan/fukuoka/okawa	42	438	f		2026-07-08 09:54:46.236+00	2026-06-13 08:18:11.251+00	city	3
61	{"en": "Yukuhashi", "ja": "行橋", "ko": "유쿠하시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_yukuhashi	location/japan/fukuoka/yukuhashi	42	439	f		2026-07-08 09:54:46.247+00	2026-06-13 08:18:11.252+00	city	3
62	{"en": "Buzen", "ja": "豊前", "ko": "부젠"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_buzen	location/japan/fukuoka/buzen	42	440	f		2026-07-08 09:54:46.259+00	2026-06-13 08:18:11.254+00	city	3
63	{"en": "Nakama", "ja": "中間", "ko": "나카마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_nakama	location/japan/fukuoka/nakama	42	441	f		2026-07-08 09:54:46.271+00	2026-06-13 08:18:11.256+00	city	3
64	{"en": "Ogori", "ja": "小郡", "ko": "오고리"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_ogori	location/japan/fukuoka/ogori	42	442	f		2026-07-08 09:54:46.279+00	2026-06-13 08:18:11.258+00	city	3
65	{"en": "Chikushino", "ja": "筑紫野", "ko": "지쿠시노"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_chikushino	location/japan/fukuoka/chikushino	42	443	f		2026-07-08 09:54:46.29+00	2026-06-13 08:18:11.261+00	city	3
66	{"en": "Kasuga", "ja": "春日", "ko": "가스가"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_kasuga	location/japan/fukuoka/kasuga	42	444	f		2026-07-08 09:54:46.302+00	2026-06-13 08:18:11.263+00	city	3
67	{"en": "Onojo", "ja": "大野城", "ko": "오노조"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_onojo	location/japan/fukuoka/onojo	42	445	f		2026-07-08 09:54:46.313+00	2026-06-13 08:18:11.265+00	city	3
68	{"en": "Munakata", "ja": "宗像", "ko": "무나카타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_munakata	location/japan/fukuoka/munakata	42	446	f		2026-07-08 09:54:46.333+00	2026-06-13 08:18:11.267+00	city	3
69	{"en": "Dazaifu", "ja": "太宰府", "ko": "다자이후"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_dazaifu	location/japan/fukuoka/dazaifu	42	447	f		2026-07-08 09:54:46.347+00	2026-06-13 08:18:11.269+00	city	3
31	{"en": "Nara", "ja": "奈良", "ko": "나라"}	{"en": "", "ja": "", "ko": ""}	location_japan_nara	location/japan/nara	2	40	f		2026-07-08 09:54:45.837+00	2026-06-13 08:18:11.188+00	prefecture	2
32	{"en": "Wakayama", "ja": "和歌山", "ko": "와카야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_wakayama	location/japan/wakayama	2	41	f		2026-07-08 09:54:45.849+00	2026-06-13 08:18:11.19+00	prefecture	2
33	{"en": "Tottori", "ja": "鳥取", "ko": "돗토리"}	{"en": "", "ja": "", "ko": ""}	location_japan_tottori	location/japan/tottori	2	42	f		2026-07-08 09:54:45.859+00	2026-06-13 08:18:11.192+00	prefecture	2
34	{"en": "Shimane", "ja": "島根", "ko": "시마네"}	{"en": "", "ja": "", "ko": ""}	location_japan_shimane	location/japan/shimane	2	43	f		2026-07-08 09:54:45.867+00	2026-06-13 08:18:11.194+00	prefecture	2
35	{"en": "Okayama", "ja": "岡山", "ko": "오카야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_okayama	location/japan/okayama	2	44	f		2026-07-08 09:54:45.873+00	2026-06-13 08:18:11.196+00	prefecture	2
36	{"en": "Hiroshima", "ja": "広島", "ko": "히로시마"}	{"en": "", "ja": "", "ko": ""}	location_japan_hiroshima	location/japan/hiroshima	2	45	f		2026-07-08 09:54:45.879+00	2026-06-13 08:18:11.198+00	prefecture	2
37	{"en": "Yamaguchi", "ja": "山口", "ko": "야마구치"}	{"en": "", "ja": "", "ko": ""}	location_japan_yamaguchi	location/japan/yamaguchi	2	46	f		2026-07-08 09:54:45.885+00	2026-06-13 08:18:11.2+00	prefecture	2
93	{"en": "Aoba", "ja": "青葉", "ko": "아오바"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_aoba	location/japan/fukuoka/fukuoka/higashi/aoba	86	62	t		2026-07-08 09:54:46.639+00	2026-06-13 08:18:11.312+00	district	5
94	{"en": "Otake", "ja": "大岳", "ko": "오타케"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_otake	location/japan/fukuoka/fukuoka/higashi/otake	86	63	t		2026-07-08 09:54:46.647+00	2026-06-13 08:18:11.314+00	district	5
95	{"en": "Kaizuka Danchi", "ja": "貝塚団地", "ko": "가이즈카 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_kaizuka_danchi	location/japan/fukuoka/fukuoka/higashi/kaizuka-danchi	86	64	t		2026-07-08 09:54:46.664+00	2026-06-13 08:18:11.316+00	district	5
96	{"en": "Kashii", "ja": "香椎", "ko": "가시이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_kashii	location/japan/fukuoka/fukuoka/higashi/kashii	86	65	t		2026-07-08 09:54:46.67+00	2026-06-13 08:18:11.317+00	district	5
98	{"en": "Kashii Eki Mae", "ja": "香椎駅前", "ko": "가시이역 앞"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_kashii_ekimae	location/japan/fukuoka/fukuoka/higashi/kashii-ekimae	86	67	t		2026-07-08 09:54:46.69+00	2026-06-13 08:18:11.321+00	district	5
99	{"en": "Kashii Teriha", "ja": "香椎照葉", "ko": "가시이 테리하"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_kashii_teriha	location/japan/fukuoka/fukuoka/higashi/kashii-teriha	86	68	t		2026-07-08 09:54:46.699+00	2026-06-13 08:18:11.323+00	district	5
100	{"en": "Kashii Dai", "ja": "香椎台", "ko": "가시이다이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_kashii_dai	location/japan/fukuoka/fukuoka/higashi/kashii-dai	86	69	t		2026-07-08 09:54:46.709+00	2026-06-13 08:18:11.324+00	district	5
101	{"en": "Kashii Danchi", "ja": "香椎団地", "ko": "가시이 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_kashii_danchi	location/japan/fukuoka/fukuoka/higashi/kashii-danchi	86	70	t		2026-07-08 09:54:46.718+00	2026-06-13 08:18:11.326+00	district	5
102	{"en": "Kashiihama", "ja": "香椎浜", "ko": "가시이하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_kashiihama	location/japan/fukuoka/fukuoka/higashi/kashiihama	86	71	t		2026-07-08 09:54:46.726+00	2026-06-13 08:18:11.328+00	district	5
103	{"en": "Kashiihama Futo", "ja": "香椎浜ふ頭", "ko": "가시이하마 부두"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_kashiihama_futo	location/japan/fukuoka/fukuoka/higashi/kashiihama-futo	86	72	t		2026-07-08 09:54:46.734+00	2026-06-13 08:18:11.33+00	district	5
104	{"en": "Kasumigaoka", "ja": "香住ヶ丘", "ko": "가스미가오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_kasumigaoka	location/japan/fukuoka/fukuoka/higashi/kasumigaoka	86	73	t		2026-07-08 09:54:46.742+00	2026-06-13 08:18:11.331+00	district	5
105	{"en": "Kamata", "ja": "蒲田", "ko": "가마타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_kamata	location/japan/fukuoka/fukuoka/higashi/kamata	86	74	t		2026-07-08 09:54:46.751+00	2026-06-13 08:18:11.333+00	district	5
106	{"en": "Gannosu", "ja": "雁の巣", "ko": "간노스"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_gannosu	location/japan/fukuoka/fukuoka/higashi/gannosu	86	75	t		2026-07-08 09:54:46.764+00	2026-06-13 08:18:11.335+00	district	5
108	{"en": "Saitozaki", "ja": "西戸崎", "ko": "사이토자키"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_saitozaki	location/japan/fukuoka/fukuoka/higashi/saitozaki	86	77	t		2026-07-08 09:54:46.787+00	2026-06-13 08:18:11.339+00	district	5
110	{"en": "Shimobaru", "ja": "下原", "ko": "시모바루"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_shimobaru	location/japan/fukuoka/fukuoka/higashi/shimobaru	86	79	t		2026-07-08 09:54:46.806+00	2026-06-13 08:18:11.342+00	district	5
111	{"en": "Sharyo", "ja": "社領", "ko": "샤료"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_sharyo	location/japan/fukuoka/fukuoka/higashi/sharyo	86	80	t		2026-07-08 09:54:46.812+00	2026-06-13 08:18:11.344+00	district	5
113	{"en": "Takamidai", "ja": "高美台", "ko": "다카미다이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_takamidai	location/japan/fukuoka/fukuoka/higashi/takamidai	86	82	t		2026-07-08 09:54:46.827+00	2026-06-13 08:18:11.347+00	district	5
114	{"en": "Tatara", "ja": "多々良", "ko": "다타라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_tatara	location/japan/fukuoka/fukuoka/higashi/tatara	86	83	t		2026-07-08 09:54:46.835+00	2026-06-13 08:18:11.348+00	district	5
115	{"en": "Tanotsu", "ja": "多の津", "ko": "다노쓰"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_tanotsu	location/japan/fukuoka/fukuoka/higashi/tanotsu	86	84	t		2026-07-08 09:54:46.845+00	2026-06-13 08:18:11.35+00	district	5
116	{"en": "Chihaya", "ja": "千早", "ko": "치하야"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_chihaya	location/japan/fukuoka/fukuoka/higashi/chihaya	86	85	t		2026-07-08 09:54:46.853+00	2026-06-13 08:18:11.352+00	district	5
117	{"en": "Doi", "ja": "土井", "ko": "도이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_doi	location/japan/fukuoka/fukuoka/higashi/doi	86	86	t		2026-07-08 09:54:46.861+00	2026-06-13 08:18:11.354+00	district	5
287	{"en": "Oaza Kashihara", "ja": "大字柏原", "ko": "오아자 가시하라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_oaza_kashihara	location/japan/fukuoka/fukuoka/minami/oaza-kashihara	89	259	t		2026-07-08 09:54:48.101+00	2026-06-13 08:18:11.681+00	district	5
401	{"en": "Oaza Nishiirube", "ja": "大字西入部", "ko": "오아자 니시이루베"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_nishiirube	location/japan/fukuoka/fukuoka/sawara/oaza-nishiirube	91	375	t		2026-07-08 09:54:48.924+00	2026-06-13 08:18:11.96+00	district	5
51	{"en": "Fukuoka", "ja": "福岡", "ko": "후쿠오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka	location/japan/fukuoka/fukuoka	42	60	t		2026-07-08 09:54:46.134+00	2026-06-13 08:18:11.229+00	city	3
42	{"en": "Fukuoka", "ja": "福岡", "ko": "후쿠오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka	location/japan/fukuoka	2	51	t		2026-07-08 09:54:45.923+00	2026-06-13 08:18:11.212+00	prefecture	2
86	{"en": "Higashi", "ja": "東", "ko": "히가시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi	location/japan/fukuoka/fukuoka/higashi	51	61	t		2026-07-08 09:54:46.557+00	2026-06-13 08:18:11.301+00	ward	4
87	{"en": "Hakata", "ja": "博多", "ko": "하카타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata	location/japan/fukuoka/fukuoka/hakata	51	118	t		2026-07-08 09:54:46.566+00	2026-06-13 08:18:11.302+00	ward	4
88	{"en": "Chuo", "ja": "中央", "ko": "주오"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo	location/japan/fukuoka/fukuoka/chuo	51	192	t		2026-07-08 09:54:46.576+00	2026-06-13 08:18:11.304+00	ward	4
89	{"en": "Minami", "ja": "南", "ko": "미나미"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami	location/japan/fukuoka/fukuoka/minami	51	247	t		2026-07-08 09:54:46.588+00	2026-06-13 08:18:11.306+00	ward	4
90	{"en": "Jonan", "ja": "城南", "ko": "조난"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan	location/japan/fukuoka/fukuoka/jonan	51	298	t		2026-07-08 09:54:46.599+00	2026-06-13 08:18:11.308+00	ward	4
91	{"en": "Sawara", "ja": "早良", "ko": "사와라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara	location/japan/fukuoka/fukuoka/sawara	51	328	t		2026-07-08 09:54:46.614+00	2026-06-13 08:18:11.309+00	ward	4
92	{"en": "Nishi", "ja": "西", "ko": "니시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi	location/japan/fukuoka/fukuoka/nishi	51	381	t		2026-07-08 09:54:46.629+00	2026-06-13 08:18:11.311+00	ward	4
118	{"en": "Tonoharu", "ja": "唐原", "ko": "도노하루"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_tonoharu	location/japan/fukuoka/fukuoka/higashi/tonoharu	86	87	t		2026-07-08 09:54:46.871+00	2026-06-13 08:18:11.356+00	district	5
119	{"en": "Nago", "ja": "名子", "ko": "나고"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_nago	location/japan/fukuoka/fukuoka/higashi/nago	86	88	t		2026-07-08 09:54:46.882+00	2026-06-13 08:18:11.358+00	district	5
120	{"en": "Najima", "ja": "名島", "ko": "나지마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_najima	location/japan/fukuoka/fukuoka/higashi/najima	86	89	t		2026-07-08 09:54:46.913+00	2026-06-13 08:18:11.359+00	district	5
121	{"en": "Nata", "ja": "奈多", "ko": "나타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_nata	location/japan/fukuoka/fukuoka/higashi/nata	86	90	t		2026-07-08 09:54:46.92+00	2026-06-13 08:18:11.361+00	district	5
122	{"en": "Nata Danchi", "ja": "奈多団地", "ko": "나타 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_nata_danchi	location/japan/fukuoka/fukuoka/higashi/nata-danchi	86	91	t		2026-07-08 09:54:46.926+00	2026-06-13 08:18:11.363+00	district	5
123	{"en": "Hakozaki", "ja": "箱崎", "ko": "하코자키"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_hakozaki	location/japan/fukuoka/fukuoka/higashi/hakozaki	86	92	t		2026-07-08 09:54:46.931+00	2026-06-13 08:18:11.365+00	district	5
124	{"en": "Hakozaki Futo", "ja": "箱崎ふ頭", "ko": "하코자키 부두"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_hakozaki_futo	location/japan/fukuoka/fukuoka/higashi/hakozaki-futo	86	93	t		2026-07-08 09:54:46.936+00	2026-06-13 08:18:11.366+00	district	5
125	{"en": "Hakomatsu", "ja": "筥松", "ko": "하코마쓰"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_hakomatsu	location/japan/fukuoka/fukuoka/higashi/hakomatsu	86	94	t		2026-07-08 09:54:46.943+00	2026-06-13 08:18:11.369+00	district	5
126	{"en": "Hakomatsu Shimmachi", "ja": "筥松新町", "ko": "하코마쓰 신마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_hakomatsu_shimmachi	location/japan/fukuoka/fukuoka/higashi/hakomatsu-shimmachi	86	95	t		2026-07-08 09:54:46.952+00	2026-06-13 08:18:11.37+00	district	5
127	{"en": "Hatta", "ja": "八田", "ko": "핫타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_hatta	location/japan/fukuoka/fukuoka/higashi/hatta	86	96	t		2026-07-08 09:54:46.96+00	2026-06-13 08:18:11.372+00	district	5
128	{"en": "Harada", "ja": "原田", "ko": "하라다"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_harada	location/japan/fukuoka/fukuoka/higashi/harada	86	97	t		2026-07-08 09:54:46.967+00	2026-06-13 08:18:11.374+00	district	5
130	{"en": "Futamatase", "ja": "二又瀬", "ko": "후타마타세"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_futamatase	location/japan/fukuoka/fukuoka/higashi/futamatase	86	99	t		2026-07-08 09:54:46.981+00	2026-06-13 08:18:11.378+00	district	5
131	{"en": "Futamatase Shimmachi", "ja": "二又瀬新町", "ko": "후타마타세 신마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_futamatase_shimmachi	location/japan/fukuoka/fukuoka/higashi/futamatase-shimmachi	86	100	t		2026-07-08 09:54:46.985+00	2026-06-13 08:18:11.38+00	district	5
132	{"en": "Maedashi", "ja": "馬出", "ko": "마이다시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_maedashi	location/japan/fukuoka/fukuoka/higashi/maedashi	86	101	t		2026-07-08 09:54:46.99+00	2026-06-13 08:18:11.382+00	district	5
133	{"en": "Maimatsubara", "ja": "舞松原", "ko": "마이마쓰바라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_maimatsubara	location/japan/fukuoka/fukuoka/higashi/maimatsubara	86	102	t		2026-07-08 09:54:46.997+00	2026-06-13 08:18:11.384+00	district	5
134	{"en": "Matsukadai", "ja": "松香台", "ko": "마쓰카다이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_matsukadai	location/japan/fukuoka/fukuoka/higashi/matsukadai	86	103	t		2026-07-08 09:54:47.004+00	2026-06-13 08:18:11.386+00	district	5
135	{"en": "Matsuzaki", "ja": "松崎", "ko": "마쓰자키"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_matsuzaki	location/japan/fukuoka/fukuoka/higashi/matsuzaki	86	104	t		2026-07-08 09:54:47.012+00	2026-06-13 08:18:11.388+00	district	5
136	{"en": "Matsushima", "ja": "松島", "ko": "마쓰시마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_matsushima	location/japan/fukuoka/fukuoka/higashi/matsushima	86	105	t		2026-07-08 09:54:47.021+00	2026-06-13 08:18:11.389+00	district	5
137	{"en": "Matsuda", "ja": "松田", "ko": "마쓰다"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_matsuda	location/japan/fukuoka/fukuoka/higashi/matsuda	86	106	t		2026-07-08 09:54:47.029+00	2026-06-13 08:18:11.391+00	district	5
138	{"en": "Mishimazaki", "ja": "御島崎", "ko": "미시마자키"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_mishimazaki	location/japan/fukuoka/fukuoka/higashi/mishimazaki	86	107	t		2026-07-08 09:54:47.036+00	2026-06-13 08:18:11.393+00	district	5
140	{"en": "Mitoma", "ja": "三苫", "ko": "미토마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_mitoma	location/japan/fukuoka/fukuoka/higashi/mitoma	86	109	t		2026-07-08 09:54:47.059+00	2026-06-13 08:18:11.396+00	district	5
141	{"en": "Midorigaoka", "ja": "みどりが丘", "ko": "미도리가오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_midorigaoka	location/japan/fukuoka/fukuoka/higashi/midorigaoka	86	110	t		2026-07-08 09:54:47.068+00	2026-06-13 08:18:11.398+00	district	5
143	{"en": "Miwadai", "ja": "美和台", "ko": "미와다이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_miwadai	location/japan/fukuoka/fukuoka/higashi/miwadai	86	112	t		2026-07-08 09:54:47.091+00	2026-06-13 08:18:11.402+00	district	5
144	{"en": "Miwadai Shimmachi", "ja": "美和台新町", "ko": "미와다이 신마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_miwadai_shimmachi	location/japan/fukuoka/fukuoka/higashi/miwadai-shimmachi	86	113	t		2026-07-08 09:54:47.103+00	2026-06-13 08:18:11.404+00	district	5
145	{"en": "Wakamiya", "ja": "若宮", "ko": "와카미야"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_wakamiya	location/japan/fukuoka/fukuoka/higashi/wakamiya	86	114	t		2026-07-08 09:54:47.128+00	2026-06-13 08:18:11.405+00	district	5
146	{"en": "Wajiro", "ja": "和白", "ko": "와지로"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_wajiro	location/japan/fukuoka/fukuoka/higashi/wajiro	86	115	t		2026-07-08 09:54:47.137+00	2026-06-13 08:18:11.413+00	district	5
147	{"en": "Wajirogaoka", "ja": "和白丘", "ko": "와지로가오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_wajirogaoka	location/japan/fukuoka/fukuoka/higashi/wajirogaoka	86	116	t		2026-07-08 09:54:47.145+00	2026-06-13 08:18:11.415+00	district	5
148	{"en": "Wajirohigashi", "ja": "和白東", "ko": "와지로히가시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_wajirohigashi	location/japan/fukuoka/fukuoka/higashi/wajirohigashi	86	117	t		2026-07-08 09:54:47.154+00	2026-06-13 08:18:11.418+00	district	5
149	{"en": "Aioimachi", "ja": "相生町", "ko": "아이오이마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_aioimachi	location/japan/fukuoka/fukuoka/hakata/aioimachi	87	119	t		2026-07-08 09:54:47.164+00	2026-06-13 08:18:11.42+00	district	5
150	{"en": "Aoki", "ja": "青木", "ko": "아오키"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_aoki	location/japan/fukuoka/fukuoka/hakata/aoki	87	120	t		2026-07-08 09:54:47.182+00	2026-06-13 08:18:11.421+00	district	5
151	{"en": "Isoda", "ja": "井相田", "ko": "이소다"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_isoda	location/japan/fukuoka/fukuoka/hakata/isoda	87	121	t		2026-07-08 09:54:47.203+00	2026-06-13 08:18:11.423+00	district	5
152	{"en": "Itazuke", "ja": "板付", "ko": "이타즈케"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_itazuke	location/japan/fukuoka/fukuoka/hakata/itazuke	87	122	t		2026-07-08 09:54:47.22+00	2026-06-13 08:18:11.424+00	district	5
153	{"en": "Urata", "ja": "浦田", "ko": "우라타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_urata	location/japan/fukuoka/fukuoka/hakata/urata	87	123	t		2026-07-08 09:54:47.233+00	2026-06-13 08:18:11.426+00	district	5
154	{"en": "Enokida", "ja": "榎田", "ko": "에노키다"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_enokida	location/japan/fukuoka/fukuoka/hakata/enokida	87	124	t		2026-07-08 09:54:47.243+00	2026-06-13 08:18:11.428+00	district	5
155	{"en": "Oi", "ja": "大井", "ko": "오이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_oi	location/japan/fukuoka/fukuoka/hakata/oi	87	125	t		2026-07-08 09:54:47.257+00	2026-06-13 08:18:11.429+00	district	5
157	{"en": "Katakasu", "ja": "堅粕", "ko": "가타카스"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_katakasu	location/japan/fukuoka/fukuoka/hakata/katakasu	87	127	t		2026-07-08 09:54:47.288+00	2026-06-13 08:18:11.433+00	district	5
158	{"en": "Kanenokuma", "ja": "金の隈", "ko": "가네노쿠마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_kanenokuma	location/japan/fukuoka/fukuoka/hakata/kanenokuma	87	128	t		2026-07-08 09:54:47.304+00	2026-06-13 08:18:11.435+00	district	5
159	{"en": "Kamikawabatamachi", "ja": "上川端町", "ko": "가미카와바타마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_kamikawabatamachi	location/japan/fukuoka/fukuoka/hakata/kamikawabatamachi	87	129	t		2026-07-08 09:54:47.317+00	2026-06-13 08:18:11.437+00	district	5
160	{"en": "Kamigofukumachi", "ja": "上呉服町", "ko": "가미고후쿠마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_kamigofukumachi	location/japan/fukuoka/fukuoka/hakata/kamigofukumachi	87	130	t		2026-07-08 09:54:47.332+00	2026-06-13 08:18:11.439+00	district	5
161	{"en": "Kamimuta", "ja": "上牟田", "ko": "가미무타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_kamimuta	location/japan/fukuoka/fukuoka/hakata/kamimuta	87	131	t		2026-07-08 09:54:47.338+00	2026-06-13 08:18:11.441+00	district	5
162	{"en": "Kamiyamachi", "ja": "神屋町", "ko": "가미야마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_kamiyamachi	location/japan/fukuoka/fukuoka/hakata/kamiyamachi	87	132	t		2026-07-08 09:54:47.344+00	2026-06-13 08:18:11.442+00	district	5
163	{"en": "Gionmachi", "ja": "祇園町", "ko": "기온마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_gionmachi	location/japan/fukuoka/fukuoka/hakata/gionmachi	87	133	t		2026-07-08 09:54:47.359+00	2026-06-13 08:18:11.444+00	district	5
164	{"en": "Gintenmachi", "ja": "銀天町", "ko": "긴텐마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_gintenmachi	location/japan/fukuoka/fukuoka/hakata/gintenmachi	87	134	t		2026-07-08 09:54:47.368+00	2026-06-13 08:18:11.446+00	district	5
165	{"en": "Kukomae", "ja": "空港前", "ko": "구코마에"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_kukomae	location/japan/fukuoka/fukuoka/hakata/kukomae	87	135	t		2026-07-08 09:54:47.378+00	2026-06-13 08:18:11.447+00	district	5
166	{"en": "Gokushomachi", "ja": "御供所町", "ko": "고쿠쇼마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_gokushomachi	location/japan/fukuoka/fukuoka/hakata/gokushomachi	87	136	t		2026-07-08 09:54:47.389+00	2026-06-13 08:18:11.449+00	district	5
167	{"en": "Kotobukimachi", "ja": "寿町", "ko": "고토부키마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_kotobukimachi	location/japan/fukuoka/fukuoka/hakata/kotobukimachi	87	137	t		2026-07-08 09:54:47.4+00	2026-06-13 08:18:11.451+00	district	5
168	{"en": "Komondomachi", "ja": "古門戸町", "ko": "고몬도마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_komondomachi	location/japan/fukuoka/fukuoka/hakata/komondomachi	87	138	t		2026-07-08 09:54:47.406+00	2026-06-13 08:18:11.453+00	district	5
170	{"en": "Sanno", "ja": "山王", "ko": "산노"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_sanno	location/japan/fukuoka/fukuoka/hakata/sanno	87	140	t		2026-07-08 09:54:47.429+00	2026-06-13 08:18:11.456+00	district	5
171	{"en": "Shinonomemachi", "ja": "東雲町", "ko": "시노노메마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_shinonomemachi	location/japan/fukuoka/fukuoka/hakata/shinonomemachi	87	141	t		2026-07-08 09:54:47.449+00	2026-06-13 08:18:11.458+00	district	5
172	{"en": "Shimokawabatamachi", "ja": "下川端町", "ko": "시모카와바타마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_shimokawabatamachi	location/japan/fukuoka/fukuoka/hakata/shimokawabatamachi	87	142	t		2026-07-08 09:54:47.459+00	2026-06-13 08:18:11.461+00	district	5
174	{"en": "Shonammachi", "ja": "昭南町", "ko": "쇼난마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_shonammachi	location/japan/fukuoka/fukuoka/hakata/shonammachi	87	144	t		2026-07-08 09:54:47.473+00	2026-06-13 08:18:11.464+00	district	5
175	{"en": "Shinwamachi", "ja": "新和町", "ko": "신와마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_shinwamachi	location/japan/fukuoka/fukuoka/hakata/shinwamachi	87	145	t		2026-07-08 09:54:47.479+00	2026-06-13 08:18:11.466+00	district	5
176	{"en": "Susakimachi", "ja": "須崎町", "ko": "스사키마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_susakimachi	location/japan/fukuoka/fukuoka/hakata/susakimachi	87	146	t		2026-07-08 09:54:47.483+00	2026-06-13 08:18:11.468+00	district	5
177	{"en": "Sumiyoshi", "ja": "住吉", "ko": "스미요시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_sumiyoshi	location/japan/fukuoka/fukuoka/hakata/sumiyoshi	87	147	t		2026-07-08 09:54:47.487+00	2026-06-13 08:18:11.47+00	district	5
178	{"en": "Sekijomachi", "ja": "石城町", "ko": "세키조마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_sekijomachi	location/japan/fukuoka/fukuoka/hakata/sekijomachi	87	148	t		2026-07-08 09:54:47.493+00	2026-06-13 08:18:11.471+00	district	5
179	{"en": "Taihakumachi", "ja": "大博町", "ko": "다이하쿠마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_taihakumachi	location/japan/fukuoka/fukuoka/hakata/taihakumachi	87	149	t		2026-07-08 09:54:47.497+00	2026-06-13 08:18:11.473+00	district	5
180	{"en": "Takeokamachi", "ja": "竹丘町", "ko": "다케오카마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_takeokamachi	location/japan/fukuoka/fukuoka/hakata/takeokamachi	87	150	t		2026-07-08 09:54:47.502+00	2026-06-13 08:18:11.474+00	district	5
182	{"en": "Chikkohonmachi", "ja": "築港本町", "ko": "짓코혼마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_chikkohonmachi	location/japan/fukuoka/fukuoka/hakata/chikkohonmachi	87	152	t		2026-07-08 09:54:47.51+00	2026-06-13 08:18:11.478+00	district	5
183	{"en": "Chiyo", "ja": "千代", "ko": "지요"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_chiyo	location/japan/fukuoka/fukuoka/hakata/chiyo	87	153	t		2026-07-08 09:54:47.514+00	2026-06-13 08:18:11.479+00	district	5
184	{"en": "Tsukiguma", "ja": "月隈", "ko": "쓰키구마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_tsukiguma	location/japan/fukuoka/fukuoka/hakata/tsukiguma	87	154	t		2026-07-08 09:54:47.518+00	2026-06-13 08:18:11.481+00	district	5
185	{"en": "Tsunabamachi", "ja": "綱場町", "ko": "쓰나바마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_tsunabamachi	location/japan/fukuoka/fukuoka/hakata/tsunabamachi	87	155	t		2026-07-08 09:54:47.523+00	2026-06-13 08:18:11.483+00	district	5
186	{"en": "Tsumashoji", "ja": "対馬小路", "ko": "쓰마쇼지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_tsumashoji	location/japan/fukuoka/fukuoka/hakata/tsumashoji	87	156	t		2026-07-08 09:54:47.527+00	2026-06-13 08:18:11.485+00	district	5
187	{"en": "Tenyamachi", "ja": "店屋町", "ko": "덴야마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_tenyamachi	location/japan/fukuoka/fukuoka/hakata/tenyamachi	87	157	t		2026-07-08 09:54:47.531+00	2026-06-13 08:18:11.487+00	district	5
188	{"en": "Toko", "ja": "東光", "ko": "도코"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_toko	location/japan/fukuoka/fukuoka/hakata/toko	87	158	t		2026-07-08 09:54:47.535+00	2026-06-13 08:18:11.489+00	district	5
189	{"en": "Tokojimachi", "ja": "東光寺町", "ko": "도코지마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_tokojimachi	location/japan/fukuoka/fukuoka/hakata/tokojimachi	87	159	t		2026-07-08 09:54:47.538+00	2026-06-13 08:18:11.49+00	district	5
190	{"en": "Naka", "ja": "那珂", "ko": "나카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_naka	location/japan/fukuoka/fukuoka/hakata/naka	87	160	t		2026-07-08 09:54:47.543+00	2026-06-13 08:18:11.492+00	district	5
192	{"en": "Nakasu", "ja": "中洲", "ko": "나카스"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_nakasu	location/japan/fukuoka/fukuoka/hakata/nakasu	87	162	t		2026-07-08 09:54:47.551+00	2026-06-13 08:18:11.496+00	district	5
193	{"en": "Nakasu Nakashimamachi", "ja": "中洲中島町", "ko": "나카스 나카시마마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_nakasunakashimamachi	location/japan/fukuoka/fukuoka/hakata/nakasunakashimamachi	87	163	t		2026-07-08 09:54:47.554+00	2026-06-13 08:18:11.497+00	district	5
194	{"en": "Narayamachi", "ja": "奈良屋町", "ko": "나라야마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_narayamachi	location/japan/fukuoka/fukuoka/hakata/narayamachi	87	164	t		2026-07-08 09:54:47.558+00	2026-06-13 08:18:11.499+00	district	5
195	{"en": "Nishitsukiguma", "ja": "西月隈", "ko": "니시쓰키구마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_nishitsukiguma	location/japan/fukuoka/fukuoka/hakata/nishitsukiguma	87	165	t		2026-07-08 09:54:47.57+00	2026-06-13 08:18:11.501+00	district	5
196	{"en": "Nishiharumachi", "ja": "西春町", "ko": "니시하루마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_nishiharumachi	location/japan/fukuoka/fukuoka/hakata/nishiharumachi	87	166	t		2026-07-08 09:54:47.575+00	2026-06-13 08:18:11.503+00	district	5
197	{"en": "Hakataeki Chuogai", "ja": "博多駅中央街", "ko": "하카타역 중앙가"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_hakataeki_chuogai	location/japan/fukuoka/fukuoka/hakata/hakataeki-chuogai	87	167	t		2026-07-08 09:54:47.579+00	2026-06-13 08:18:11.504+00	district	5
200	{"en": "Hakataeki Minami", "ja": "博多駅南", "ko": "하카타역 남쪽"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_hakataeki_minami	location/japan/fukuoka/fukuoka/hakata/hakataeki-minami	87	170	t		2026-07-08 09:54:47.592+00	2026-06-13 08:18:11.511+00	district	5
201	{"en": "Harumachi", "ja": "春町", "ko": "하루마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_harumachi	location/japan/fukuoka/fukuoka/hakata/harumachi	87	171	t		2026-07-08 09:54:47.596+00	2026-06-13 08:18:11.512+00	district	5
202	{"en": "Hanmichibashi", "ja": "半道橋", "ko": "한미치바시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_hanmichibashi	location/japan/fukuoka/fukuoka/hakata/hanmichibashi	87	172	t		2026-07-08 09:54:47.6+00	2026-06-13 08:18:11.514+00	district	5
203	{"en": "Hiemachi", "ja": "比恵町", "ko": "히에마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_hiemachi	location/japan/fukuoka/fukuoka/hakata/hiemachi	87	173	t		2026-07-08 09:54:47.604+00	2026-06-13 08:18:11.516+00	district	5
204	{"en": "Hikarigaokamachi", "ja": "光丘町", "ko": "히카리가오카마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_hikarigaokamachi	location/japan/fukuoka/fukuoka/hakata/hikarigaokamachi	87	174	t		2026-07-08 09:54:47.609+00	2026-06-13 08:18:11.518+00	district	5
205	{"en": "Higashikoen", "ja": "東公園", "ko": "히가시공원"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_higashikoen	location/japan/fukuoka/fukuoka/hakata/higashikoen	87	175	t		2026-07-08 09:54:47.613+00	2026-06-13 08:18:11.52+00	district	5
206	{"en": "Higashitsukiguma", "ja": "東月隈", "ko": "히가시쓰키구마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_higashitsukiguma	location/japan/fukuoka/fukuoka/hakata/higashitsukiguma	87	176	t		2026-07-08 09:54:47.617+00	2026-06-13 08:18:11.521+00	district	5
207	{"en": "Higashinaka", "ja": "東那珂", "ko": "히가시나카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_higashinaka	location/japan/fukuoka/fukuoka/hakata/higashinaka	87	177	t		2026-07-08 09:54:47.621+00	2026-06-13 08:18:11.523+00	district	5
208	{"en": "Higashihie", "ja": "東比恵", "ko": "히가시히에"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_higashihie	location/japan/fukuoka/fukuoka/hakata/higashihie	87	178	t		2026-07-08 09:54:47.625+00	2026-06-13 08:18:11.525+00	district	5
209	{"en": "Higashihirao", "ja": "東平尾", "ko": "히가시히라오"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_higashihirao	location/japan/fukuoka/fukuoka/hakata/higashihirao	87	179	t		2026-07-08 09:54:47.629+00	2026-06-13 08:18:11.526+00	district	5
211	{"en": "Minamihachimanmachi", "ja": "南八幡町", "ko": "미나미하치만마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_minamihachimanmachi	location/japan/fukuoka/fukuoka/hakata/minamihachimanmachi	87	181	t		2026-07-08 09:54:47.637+00	2026-06-13 08:18:11.53+00	district	5
212	{"en": "Minamihonmachi", "ja": "南本町", "ko": "미나미혼마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_minamihonmachi	location/japan/fukuoka/fukuoka/hakata/minamihonmachi	87	182	t		2026-07-08 09:54:47.64+00	2026-06-13 08:18:11.531+00	district	5
213	{"en": "Minoshima", "ja": "美野島", "ko": "미노시마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_minoshima	location/japan/fukuoka/fukuoka/hakata/minoshima	87	183	t		2026-07-08 09:54:47.644+00	2026-06-13 08:18:11.533+00	district	5
214	{"en": "Mugino", "ja": "麦野", "ko": "무기노"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_mugino	location/japan/fukuoka/fukuoka/hakata/mugino	87	184	t		2026-07-08 09:54:47.647+00	2026-06-13 08:18:11.535+00	district	5
215	{"en": "Motomachi", "ja": "元町", "ko": "모토마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_motomachi	location/japan/fukuoka/fukuoka/hakata/motomachi	87	185	t		2026-07-08 09:54:47.651+00	2026-06-13 08:18:11.536+00	district	5
216	{"en": "Morooka", "ja": "諸岡", "ko": "모로오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_morooka	location/japan/fukuoka/fukuoka/hakata/morooka	87	186	t		2026-07-08 09:54:47.654+00	2026-06-13 08:18:11.538+00	district	5
218	{"en": "Yoshizuka", "ja": "吉塚", "ko": "요시즈카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_yoshizuka	location/japan/fukuoka/fukuoka/hakata/yoshizuka	87	188	t		2026-07-08 09:54:47.661+00	2026-06-13 08:18:11.541+00	district	5
219	{"en": "Yoshizuka Honmachi", "ja": "吉塚本町", "ko": "요시즈카 혼마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_yoshizuka_honmachi	location/japan/fukuoka/fukuoka/hakata/yoshizuka-honmachi	87	189	t		2026-07-08 09:54:47.665+00	2026-06-13 08:18:11.544+00	district	5
220	{"en": "Ryugeji", "ja": "立花寺", "ko": "류게지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_ryugeji	location/japan/fukuoka/fukuoka/hakata/ryugeji	87	190	t		2026-07-08 09:54:47.679+00	2026-06-13 08:18:11.545+00	district	5
221	{"en": "Reisenmachi", "ja": "冷泉町", "ko": "레이센마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_reisenmachi	location/japan/fukuoka/fukuoka/hakata/reisenmachi	87	191	t		2026-07-08 09:54:47.685+00	2026-06-13 08:18:11.547+00	district	5
222	{"en": "Akasaka", "ja": "赤坂", "ko": "아카사카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_akasaka	location/japan/fukuoka/fukuoka/chuo/akasaka	88	193	t		2026-07-08 09:54:47.689+00	2026-06-13 08:18:11.548+00	district	5
223	{"en": "Aratsu", "ja": "荒津", "ko": "아라쓰"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_aratsu	location/japan/fukuoka/fukuoka/chuo/aratsu	88	194	t		2026-07-08 09:54:47.695+00	2026-06-13 08:18:11.55+00	district	5
224	{"en": "Arato", "ja": "荒戸", "ko": "아라토"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_arato	location/japan/fukuoka/fukuoka/chuo/arato	88	195	t		2026-07-08 09:54:47.7+00	2026-06-13 08:18:11.552+00	district	5
225	{"en": "Izaki", "ja": "伊崎", "ko": "이자키"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_izaki	location/japan/fukuoka/fukuoka/chuo/izaki	88	196	t		2026-07-08 09:54:47.704+00	2026-06-13 08:18:11.553+00	district	5
226	{"en": "Izakiura", "ja": "伊崎浦", "ko": "이자키우라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_izakiura	location/japan/fukuoka/fukuoka/chuo/izakiura	88	197	t		2026-07-08 09:54:47.711+00	2026-06-13 08:18:11.555+00	district	5
227	{"en": "Imaizumi", "ja": "今泉", "ko": "이마이즈미"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_imaizumi	location/japan/fukuoka/fukuoka/chuo/imaizumi	88	198	t		2026-07-08 09:54:47.718+00	2026-06-13 08:18:11.556+00	district	5
229	{"en": "Otemon", "ja": "大手門", "ko": "오테몬"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_otemon	location/japan/fukuoka/fukuoka/chuo/otemon	88	200	t		2026-07-08 09:54:47.728+00	2026-06-13 08:18:11.56+00	district	5
232	{"en": "Omiya", "ja": "大宮", "ko": "오미야"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_omiya	location/japan/fukuoka/fukuoka/chuo/omiya	88	203	t		2026-07-08 09:54:47.742+00	2026-06-13 08:18:11.566+00	district	5
233	{"en": "Ozasa", "ja": "小笹", "ko": "오자사"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_ozasa	location/japan/fukuoka/fukuoka/chuo/ozasa	88	204	t		2026-07-08 09:54:47.746+00	2026-06-13 08:18:11.568+00	district	5
234	{"en": "Kiyokawa", "ja": "清川", "ko": "기요카와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_kiyokawa	location/japan/fukuoka/fukuoka/chuo/kiyokawa	88	205	t		2026-07-08 09:54:47.75+00	2026-06-13 08:18:11.569+00	district	5
235	{"en": "Kusagae", "ja": "草香江", "ko": "구사가에"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_kusagae	location/japan/fukuoka/fukuoka/chuo/kusagae	88	206	t		2026-07-08 09:54:47.753+00	2026-06-13 08:18:11.571+00	district	5
236	{"en": "Kuromon", "ja": "黒門", "ko": "구로몬"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_kuromon	location/japan/fukuoka/fukuoka/chuo/kuromon	88	207	t		2026-07-08 09:54:47.757+00	2026-06-13 08:18:11.573+00	district	5
237	{"en": "Kego", "ja": "警固", "ko": "게고"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_kego	location/japan/fukuoka/fukuoka/chuo/kego	88	208	t		2026-07-08 09:54:47.761+00	2026-06-13 08:18:11.574+00	district	5
238	{"en": "Goshogatani", "ja": "御所ヶ谷", "ko": "고쇼가타니"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_goshogatani	location/japan/fukuoka/fukuoka/chuo/goshogatani	88	209	t		2026-07-08 09:54:47.766+00	2026-06-13 08:18:11.576+00	district	5
239	{"en": "Sakurazaka", "ja": "桜坂", "ko": "사쿠라자카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_sakurazaka	location/japan/fukuoka/fukuoka/chuo/sakurazaka	88	210	t		2026-07-08 09:54:47.77+00	2026-06-13 08:18:11.578+00	district	5
240	{"en": "Sasaoka", "ja": "笹丘", "ko": "사사오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_sasaoka	location/japan/fukuoka/fukuoka/chuo/sasaoka	88	211	t		2026-07-08 09:54:47.774+00	2026-06-13 08:18:11.579+00	district	5
241	{"en": "Josuidori", "ja": "浄水通", "ko": "조스이도리"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_josuidori	location/japan/fukuoka/fukuoka/chuo/josuidori	88	212	t		2026-07-08 09:54:47.778+00	2026-06-13 08:18:11.581+00	district	5
242	{"en": "Jigyo", "ja": "地行", "ko": "지교"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_jigyo	location/japan/fukuoka/fukuoka/chuo/jigyo	88	213	t		2026-07-08 09:54:47.781+00	2026-06-13 08:18:11.584+00	district	5
244	{"en": "Jonai", "ja": "城内", "ko": "조나이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_jonai	location/japan/fukuoka/fukuoka/chuo/jonai	88	215	t		2026-07-08 09:54:47.789+00	2026-06-13 08:18:11.589+00	district	5
245	{"en": "Shirogane", "ja": "白金", "ko": "시로가네"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_shirogane	location/japan/fukuoka/fukuoka/chuo/shirogane	88	216	t		2026-07-08 09:54:47.802+00	2026-06-13 08:18:11.591+00	district	5
246	{"en": "Sansodori", "ja": "桜坂三丁目", "ko": "산소도리"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_sansodori	location/japan/fukuoka/fukuoka/chuo/sansodori	88	217	t		2026-07-08 09:54:47.814+00	2026-06-13 08:18:11.599+00	district	5
247	{"en": "Daimyo", "ja": "大名", "ko": "다이묘"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_daimyo	location/japan/fukuoka/fukuoka/chuo/daimyo	88	218	t		2026-07-08 09:54:47.82+00	2026-06-13 08:18:11.601+00	district	5
248	{"en": "Takasago", "ja": "高砂", "ko": "다카사고"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_takasago	location/japan/fukuoka/fukuoka/chuo/takasago	88	219	t		2026-07-08 09:54:47.83+00	2026-06-13 08:18:11.608+00	district	5
249	{"en": "Tani", "ja": "谷", "ko": "다니"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_tani	location/japan/fukuoka/fukuoka/chuo/tani	88	220	t		2026-07-08 09:54:47.849+00	2026-06-13 08:18:11.61+00	district	5
250	{"en": "Terukuni", "ja": "輝国", "ko": "데루쿠니"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_terukuni	location/japan/fukuoka/fukuoka/chuo/terukuni	88	221	t		2026-07-08 09:54:47.866+00	2026-06-13 08:18:11.612+00	district	5
251	{"en": "Tenjin", "ja": "天神", "ko": "텐진"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_tenjin	location/japan/fukuoka/fukuoka/chuo/tenjin	88	222	t		2026-07-08 09:54:47.886+00	2026-06-13 08:18:11.614+00	district	5
252	{"en": "Tojinmachi", "ja": "唐人町", "ko": "도진마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_tojinmachi	location/japan/fukuoka/fukuoka/chuo/tojinmachi	88	223	t		2026-07-08 09:54:47.903+00	2026-06-13 08:18:11.616+00	district	5
253	{"en": "Torikai", "ja": "鳥飼", "ko": "도리카이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_torikai	location/japan/fukuoka/fukuoka/chuo/torikai	88	224	t		2026-07-08 09:54:47.913+00	2026-06-13 08:18:11.619+00	district	5
254	{"en": "Nagahama", "ja": "長浜", "ko": "나가하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_nagahama	location/japan/fukuoka/fukuoka/chuo/nagahama	88	225	t		2026-07-08 09:54:47.923+00	2026-06-13 08:18:11.621+00	district	5
255	{"en": "Nanokawa", "ja": "那の川", "ko": "나노카와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_nanokawa	location/japan/fukuoka/fukuoka/chuo/nanokawa	88	226	t		2026-07-08 09:54:47.928+00	2026-06-13 08:18:11.623+00	district	5
256	{"en": "Nanotsu", "ja": "那の津", "ko": "나노쓰"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_nanotsu	location/japan/fukuoka/fukuoka/chuo/nanotsu	88	227	t		2026-07-08 09:54:47.938+00	2026-06-13 08:18:11.624+00	district	5
259	{"en": "Baikoen", "ja": "梅光園", "ko": "바이코엔"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_baikoen	location/japan/fukuoka/fukuoka/chuo/baikoen	88	230	t		2026-07-08 09:54:47.959+00	2026-06-13 08:18:11.63+00	district	5
262	{"en": "Hirao", "ja": "平尾", "ko": "히라오"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_hirao	location/japan/fukuoka/fukuoka/chuo/hirao	88	233	t		2026-07-08 09:54:47.972+00	2026-06-13 08:18:11.635+00	district	5
263	{"en": "Hiraokamachi", "ja": "平丘町", "ko": "히라오카마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_hiraokamachi	location/japan/fukuoka/fukuoka/chuo/hiraokamachi	88	234	t		2026-07-08 09:54:47.976+00	2026-06-13 08:18:11.636+00	district	5
264	{"en": "Hirao Josuimachi", "ja": "平尾浄水町", "ko": "히라오 조스이마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_hirao_josuimachi	location/japan/fukuoka/fukuoka/chuo/hirao-josuimachi	88	235	t		2026-07-08 09:54:47.981+00	2026-06-13 08:18:11.638+00	district	5
265	{"en": "Fukuhama", "ja": "福浜", "ko": "후쿠하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_fukuhama	location/japan/fukuoka/fukuoka/chuo/fukuhama	88	236	t		2026-07-08 09:54:47.986+00	2026-06-13 08:18:11.64+00	district	5
266	{"en": "Heiwa", "ja": "平和", "ko": "헤이와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_heiwa	location/japan/fukuoka/fukuoka/chuo/heiwa	88	237	t		2026-07-08 09:54:47.995+00	2026-06-13 08:18:11.642+00	district	5
268	{"en": "Maizuru", "ja": "舞鶴", "ko": "마이즈루"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_maizuru	location/japan/fukuoka/fukuoka/chuo/maizuru	88	239	t		2026-07-08 09:54:48.01+00	2026-06-13 08:18:11.645+00	district	5
269	{"en": "Minato", "ja": "港", "ko": "미나토"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_minato	location/japan/fukuoka/fukuoka/chuo/minato	88	240	t		2026-07-08 09:54:48.016+00	2026-06-13 08:18:11.647+00	district	5
270	{"en": "Minamikoen", "ja": "南公園", "ko": "미나미공원"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_minamikoen	location/japan/fukuoka/fukuoka/chuo/minamikoen	88	241	t		2026-07-08 09:54:48.029+00	2026-06-13 08:18:11.649+00	district	5
271	{"en": "Yakuin", "ja": "薬院", "ko": "야쿠인"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_yakuin	location/japan/fukuoka/fukuoka/chuo/yakuin	88	242	t		2026-07-08 09:54:48.034+00	2026-06-13 08:18:11.651+00	district	5
272	{"en": "Yakuin Ifukumachi", "ja": "薬院伊福町", "ko": "야쿠인 이푸쿠마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_yakuin_ifukumachi	location/japan/fukuoka/fukuoka/chuo/yakuin-ifukumachi	88	243	t		2026-07-08 09:54:48.039+00	2026-06-13 08:18:11.653+00	district	5
273	{"en": "Oaza Yakuin", "ja": "大字薬院", "ko": "오아자 야쿠인"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_oaza_yakuin	location/japan/fukuoka/fukuoka/chuo/oaza-yakuin	88	244	t		2026-07-08 09:54:48.043+00	2026-06-13 08:18:11.654+00	district	5
274	{"en": "Ropponmatsu", "ja": "六本松", "ko": "롯폰마쓰"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_ropponmatsu	location/japan/fukuoka/fukuoka/chuo/ropponmatsu	88	245	t		2026-07-08 09:54:48.048+00	2026-06-13 08:18:11.656+00	district	5
276	{"en": "Ijiri", "ja": "井尻", "ko": "이지리"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_ijiri	location/japan/fukuoka/fukuoka/minami/ijiri	89	248	t		2026-07-08 09:54:48.057+00	2026-06-13 08:18:11.661+00	district	5
277	{"en": "Ichizaki", "ja": "市崎", "ko": "이치자키"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_ichizaki	location/japan/fukuoka/fukuoka/minami/ichizaki	89	249	t		2026-07-08 09:54:48.061+00	2026-06-13 08:18:11.663+00	district	5
278	{"en": "Ooike", "ja": "大池", "ko": "오이케"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_ooike	location/japan/fukuoka/fukuoka/minami/ooike	89	250	t		2026-07-08 09:54:48.065+00	2026-06-13 08:18:11.665+00	district	5
279	{"en": "Oogusu", "ja": "大楠", "ko": "오구스"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_oogusu	location/japan/fukuoka/fukuoka/minami/oogusu	89	251	t		2026-07-08 09:54:48.069+00	2026-06-13 08:18:11.667+00	district	5
280	{"en": "Ohashi", "ja": "大橋", "ko": "오하시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_ohashi	location/japan/fukuoka/fukuoka/minami/ohashi	89	252	t		2026-07-08 09:54:48.074+00	2026-06-13 08:18:11.669+00	district	5
281	{"en": "Ohashi Danchi", "ja": "大橋団地", "ko": "오하시 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_ohashi_danchi	location/japan/fukuoka/fukuoka/minami/ohashi-danchi	89	253	t		2026-07-08 09:54:48.079+00	2026-06-13 08:18:11.67+00	district	5
282	{"en": "Osa", "ja": "曰佐", "ko": "오사"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_osa	location/japan/fukuoka/fukuoka/minami/osa	89	254	t		2026-07-08 09:54:48.083+00	2026-06-13 08:18:11.673+00	district	5
283	{"en": "Oritatemachi", "ja": "折立町", "ko": "오리타테마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_oritatemachi	location/japan/fukuoka/fukuoka/minami/oritatemachi	89	255	t		2026-07-08 09:54:48.087+00	2026-06-13 08:18:11.675+00	district	5
284	{"en": "Kashihara", "ja": "柏原", "ko": "가시하라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_kashihara	location/japan/fukuoka/fukuoka/minami/kashihara	89	256	t		2026-07-08 09:54:48.09+00	2026-06-13 08:18:11.676+00	district	5
285	{"en": "Keyago", "ja": "警弥郷", "ko": "케야고"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_keyago	location/japan/fukuoka/fukuoka/minami/keyago	89	257	t		2026-07-08 09:54:48.094+00	2026-06-13 08:18:11.678+00	district	5
286	{"en": "Gojikkawa", "ja": "五十川", "ko": "고짓카와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_gojikkawa	location/japan/fukuoka/fukuoka/minami/gojikkawa	89	258	t		2026-07-08 09:54:48.098+00	2026-06-13 08:18:11.68+00	district	5
288	{"en": "Sarayama", "ja": "皿山", "ko": "사라야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_sarayama	location/japan/fukuoka/fukuoka/minami/sarayama	89	260	t		2026-07-08 09:54:48.105+00	2026-06-13 08:18:11.683+00	district	5
289	{"en": "Shiobaru", "ja": "塩原", "ko": "시오바루"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_shiobaru	location/japan/fukuoka/fukuoka/minami/shiobaru	89	261	t		2026-07-08 09:54:48.11+00	2026-06-13 08:18:11.685+00	district	5
290	{"en": "Shimizu", "ja": "清水", "ko": "시미즈"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_shimizu	location/japan/fukuoka/fukuoka/minami/shimizu	89	262	t		2026-07-08 09:54:48.115+00	2026-06-13 08:18:11.687+00	district	5
293	{"en": "Takaki", "ja": "高木", "ko": "다카키"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_takaki	location/japan/fukuoka/fukuoka/minami/takaki	89	265	t		2026-07-08 09:54:48.127+00	2026-06-13 08:18:11.693+00	district	5
294	{"en": "Takamiya", "ja": "高宮", "ko": "다카미야"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_takamiya	location/japan/fukuoka/fukuoka/minami/takamiya	89	266	t		2026-07-08 09:54:48.131+00	2026-06-13 08:18:11.694+00	district	5
295	{"en": "Tamagawamachi", "ja": "玉川町", "ko": "다마가와마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_tamagawamachi	location/japan/fukuoka/fukuoka/minami/tamagawamachi	89	267	t		2026-07-08 09:54:48.142+00	2026-06-13 08:18:11.696+00	district	5
296	{"en": "Chikushigaoka", "ja": "筑紫丘", "ko": "지쿠시가오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_chikushigaoka	location/japan/fukuoka/fukuoka/minami/chikushigaoka	89	268	t		2026-07-08 09:54:48.146+00	2026-06-13 08:18:11.698+00	district	5
297	{"en": "Tsuruta", "ja": "鶴田", "ko": "쓰루타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_tsuruta	location/japan/fukuoka/fukuoka/minami/tsuruta	89	269	t		2026-07-08 09:54:48.15+00	2026-06-13 08:18:11.7+00	district	5
298	{"en": "Terazuka", "ja": "寺塚", "ko": "데라즈카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_terazuka	location/japan/fukuoka/fukuoka/minami/terazuka	89	270	t		2026-07-08 09:54:48.154+00	2026-06-13 08:18:11.702+00	district	5
299	{"en": "Nakao", "ja": "中尾", "ko": "나카오"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_nakao	location/japan/fukuoka/fukuoka/minami/nakao	89	271	t		2026-07-08 09:54:48.159+00	2026-06-13 08:18:11.704+00	district	5
300	{"en": "Nagaoka", "ja": "長丘", "ko": "나가오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_nagaoka	location/japan/fukuoka/fukuoka/minami/nagaoka	89	272	t		2026-07-08 09:54:48.163+00	2026-06-13 08:18:11.705+00	district	5
301	{"en": "Nagazumi", "ja": "長住", "ko": "나가즈미"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_nagazumi	location/japan/fukuoka/fukuoka/minami/nagazumi	89	273	t		2026-07-08 09:54:48.168+00	2026-06-13 08:18:11.707+00	district	5
302	{"en": "Nanokawa", "ja": "那の川", "ko": "나노카와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_nanokawa	location/japan/fukuoka/fukuoka/minami/nanokawa	89	274	t		2026-07-08 09:54:48.172+00	2026-06-13 08:18:11.708+00	district	5
304	{"en": "Notame", "ja": "野多目", "ko": "노타메"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_notame	location/japan/fukuoka/fukuoka/minami/notame	89	276	t		2026-07-08 09:54:48.182+00	2026-06-13 08:18:11.712+00	district	5
305	{"en": "Noma", "ja": "野間", "ko": "노마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_noma	location/japan/fukuoka/fukuoka/minami/noma	89	277	t		2026-07-08 09:54:48.187+00	2026-06-13 08:18:11.713+00	district	5
306	{"en": "Hanahata", "ja": "花畑", "ko": "하나하타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_hanahata	location/japan/fukuoka/fukuoka/minami/hanahata	89	278	t		2026-07-08 09:54:48.191+00	2026-06-13 08:18:11.715+00	district	5
308	{"en": "Heiwa", "ja": "平和", "ko": "헤이와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_heiwa	location/japan/fukuoka/fukuoka/minami/heiwa	89	280	t		2026-07-08 09:54:48.2+00	2026-06-13 08:18:11.719+00	district	5
309	{"en": "Oaza Hibaru", "ja": "大字桧原", "ko": "오아자 히바루"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_oaza_hibaru	location/japan/fukuoka/fukuoka/minami/oaza-hibaru	89	281	t		2026-07-08 09:54:48.204+00	2026-06-13 08:18:11.721+00	district	5
310	{"en": "Matoba", "ja": "的場", "ko": "마토바"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_matoba	location/japan/fukuoka/fukuoka/minami/matoba	89	282	t		2026-07-08 09:54:48.208+00	2026-06-13 08:18:11.722+00	district	5
311	{"en": "Minami Ohashi", "ja": "南大橋", "ko": "미나미오하시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_minami_ohashi	location/japan/fukuoka/fukuoka/minami/minami-ohashi	89	283	t		2026-07-08 09:54:48.213+00	2026-06-13 08:18:11.724+00	district	5
312	{"en": "Miyake", "ja": "三宅", "ko": "미야케"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_miyake	location/japan/fukuoka/fukuoka/minami/miyake	89	284	t		2026-07-08 09:54:48.218+00	2026-06-13 08:18:11.726+00	district	5
313	{"en": "Mukaishinmachi", "ja": "向新町", "ko": "무카이신마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_mukaishinmachi	location/japan/fukuoka/fukuoka/minami/mukaishinmachi	89	285	t		2026-07-08 09:54:48.222+00	2026-06-13 08:18:11.727+00	district	5
314	{"en": "Mukaino", "ja": "向野", "ko": "무카이노"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_mukaino	location/japan/fukuoka/fukuoka/minami/mukaino	89	286	t		2026-07-08 09:54:48.226+00	2026-06-13 08:18:11.729+00	district	5
315	{"en": "Yakatabaru", "ja": "屋形原", "ko": "야카타바루"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_yakatabaru	location/japan/fukuoka/fukuoka/minami/yakatabaru	89	287	t		2026-07-08 09:54:48.23+00	2026-06-13 08:18:11.731+00	district	5
316	{"en": "Yanaga", "ja": "弥永", "ko": "야나가"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_yanaga	location/japan/fukuoka/fukuoka/minami/yanaga	89	288	t		2026-07-08 09:54:48.235+00	2026-06-13 08:18:11.734+00	district	5
317	{"en": "Yanaga Danchi", "ja": "弥永団地", "ko": "야나가 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_yanaga_danchi	location/japan/fukuoka/fukuoka/minami/yanaga-danchi	89	289	t		2026-07-08 09:54:48.239+00	2026-06-13 08:18:11.735+00	district	5
318	{"en": "Yanagouchi", "ja": "柳河内", "ko": "야나고치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_yanagouchi	location/japan/fukuoka/fukuoka/minami/yanagouchi	89	290	t		2026-07-08 09:54:48.243+00	2026-06-13 08:18:11.737+00	district	5
319	{"en": "Yanase", "ja": "柳瀬", "ko": "야나세"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_yanase	location/japan/fukuoka/fukuoka/minami/yanase	89	291	t		2026-07-08 09:54:48.247+00	2026-06-13 08:18:11.74+00	district	5
320	{"en": "Yokote", "ja": "横手", "ko": "요코테"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_yokote	location/japan/fukuoka/fukuoka/minami/yokote	89	292	t		2026-07-08 09:54:48.285+00	2026-06-13 08:18:11.741+00	district	5
323	{"en": "Wakahisa", "ja": "若久", "ko": "와카히사"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_wakahisa	location/japan/fukuoka/fukuoka/minami/wakahisa	89	295	t		2026-07-08 09:54:48.326+00	2026-06-13 08:18:11.746+00	district	5
324	{"en": "Wakahisa Danchi", "ja": "若久団地", "ko": "와카히사 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_wakahisa_danchi	location/japan/fukuoka/fukuoka/minami/wakahisa-danchi	89	296	t		2026-07-08 09:54:48.344+00	2026-06-13 08:18:11.749+00	district	5
325	{"en": "Wada", "ja": "和田", "ko": "와다"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_wada	location/japan/fukuoka/fukuoka/minami/wada	89	297	t		2026-07-08 09:54:48.357+00	2026-06-13 08:18:11.751+00	district	5
326	{"en": "Arae", "ja": "荒江", "ko": "아라에"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_arae	location/japan/fukuoka/fukuoka/jonan/arae	90	299	t		2026-07-08 09:54:48.369+00	2026-06-13 08:18:11.753+00	district	5
328	{"en": "Iikura", "ja": "飯倉", "ko": "이이쿠라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_iikura	location/japan/fukuoka/fukuoka/jonan/iikura	90	301	t		2026-07-08 09:54:48.397+00	2026-06-13 08:18:11.759+00	district	5
329	{"en": "Umebayashi", "ja": "梅林", "ko": "우메바야시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_umebayashi	location/japan/fukuoka/fukuoka/jonan/umebayashi	90	302	t		2026-07-08 09:54:48.481+00	2026-06-13 08:18:11.761+00	district	5
330	{"en": "Oaza Umebayashi", "ja": "大字梅林", "ko": "오아자 우메바야시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_oaza_umebayashi	location/japan/fukuoka/fukuoka/jonan/oaza-umebayashi	90	303	t		2026-07-08 09:54:48.502+00	2026-06-13 08:18:11.763+00	district	5
331	{"en": "Katae", "ja": "片江", "ko": "가타에"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_katae	location/japan/fukuoka/fukuoka/jonan/katae	90	304	t		2026-07-08 09:54:48.518+00	2026-06-13 08:18:11.765+00	district	5
332	{"en": "Kanayama Danchi", "ja": "金山団地", "ko": "가나야마 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_kanayama_danchi	location/japan/fukuoka/fukuoka/jonan/kanayama-danchi	90	305	t		2026-07-08 09:54:48.534+00	2026-06-13 08:18:11.767+00	district	5
333	{"en": "Oaza Katae", "ja": "大字片江", "ko": "오아자 가타에"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_oaza_katae	location/japan/fukuoka/fukuoka/jonan/oaza-katae	90	306	t		2026-07-08 09:54:48.619+00	2026-06-13 08:18:11.769+00	district	5
334	{"en": "Josei Danchi", "ja": "城西団地", "ko": "조세이 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_josei_danchi	location/japan/fukuoka/fukuoka/jonan/josei-danchi	90	307	t		2026-07-08 09:54:48.623+00	2026-06-13 08:18:11.771+00	district	5
335	{"en": "Shinshoji", "ja": "神松寺", "ko": "신쇼지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_shinshoji	location/japan/fukuoka/fukuoka/jonan/shinshoji	90	308	t		2026-07-08 09:54:48.626+00	2026-06-13 08:18:11.774+00	district	5
336	{"en": "Takaradai Danchi", "ja": "宝台団地", "ko": "다카라다이 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_takaradai_danchi	location/japan/fukuoka/fukuoka/jonan/takaradai-danchi	90	309	t		2026-07-08 09:54:48.63+00	2026-06-13 08:18:11.776+00	district	5
337	{"en": "Tajima", "ja": "田島", "ko": "다지마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_tajima	location/japan/fukuoka/fukuoka/jonan/tajima	90	310	t		2026-07-08 09:54:48.636+00	2026-06-13 08:18:11.778+00	district	5
338	{"en": "Chayama", "ja": "茶山", "ko": "차야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_chayama	location/japan/fukuoka/fukuoka/jonan/chayama	90	311	t		2026-07-08 09:54:48.639+00	2026-06-13 08:18:11.78+00	district	5
339	{"en": "Tsutsumi", "ja": "堤", "ko": "쓰쓰미"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_tsutsumi	location/japan/fukuoka/fukuoka/jonan/tsutsumi	90	312	t		2026-07-08 09:54:48.643+00	2026-06-13 08:18:11.785+00	district	5
340	{"en": "Tsutsumi Danchi", "ja": "堤団地", "ko": "쓰쓰미 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_tsutsumi_danchi	location/japan/fukuoka/fukuoka/jonan/tsutsumi-danchi	90	313	t		2026-07-08 09:54:48.646+00	2026-06-13 08:18:11.788+00	district	5
341	{"en": "Tomooka", "ja": "友丘", "ko": "도모오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_tomooka	location/japan/fukuoka/fukuoka/jonan/tomooka	90	314	t		2026-07-08 09:54:48.649+00	2026-06-13 08:18:11.793+00	district	5
342	{"en": "Torikai", "ja": "鳥飼", "ko": "도리카이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_torikai	location/japan/fukuoka/fukuoka/jonan/torikai	90	315	t		2026-07-08 09:54:48.651+00	2026-06-13 08:18:11.798+00	district	5
343	{"en": "Nagao", "ja": "長尾", "ko": "나가오"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_nagao	location/japan/fukuoka/fukuoka/jonan/nagao	90	316	t		2026-07-08 09:54:48.654+00	2026-06-13 08:18:11.803+00	district	5
344	{"en": "Nanakuma", "ja": "七隈", "ko": "나나쿠마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_nanakuma	location/japan/fukuoka/fukuoka/jonan/nanakuma	90	317	t		2026-07-08 09:54:48.657+00	2026-06-13 08:18:11.807+00	district	5
346	{"en": "Hiikawa", "ja": "樋井川", "ko": "히이카와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_hiikawa	location/japan/fukuoka/fukuoka/jonan/hiikawa	90	319	t		2026-07-08 09:54:48.663+00	2026-06-13 08:18:11.814+00	district	5
380	{"en": "Hara Danchi", "ja": "原団地", "ko": "하라 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_hara_danchi	location/japan/fukuoka/fukuoka/sawara/hara-danchi	91	354	t		2026-07-08 09:54:48.864+00	2026-06-13 08:18:11.917+00	district	5
347	{"en": "Higashi Aburayama", "ja": "東油山", "ko": "히가시아부라야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_higashi_aburayama	location/japan/fukuoka/fukuoka/jonan/higashi-aburayama	90	320	t		2026-07-08 09:54:48.666+00	2026-06-13 08:18:11.819+00	district	5
348	{"en": "Befu", "ja": "別府", "ko": "벳푸"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_befu	location/japan/fukuoka/fukuoka/jonan/befu	90	321	t		2026-07-08 09:54:48.668+00	2026-06-13 08:18:11.825+00	district	5
349	{"en": "Befu Danchi", "ja": "別府団地", "ko": "벳푸 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_befu_danchi	location/japan/fukuoka/fukuoka/jonan/befu-danchi	90	322	t		2026-07-08 09:54:48.671+00	2026-06-13 08:18:11.83+00	district	5
350	{"en": "Hoshiguma", "ja": "干隈", "ko": "호시구마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_hoshiguma	location/japan/fukuoka/fukuoka/jonan/hoshiguma	90	323	t		2026-07-08 09:54:48.674+00	2026-06-13 08:18:11.842+00	district	5
351	{"en": "Oaza Higashi Aburayama", "ja": "大字東油山", "ko": "오아자 히가시아부라야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_oaza_higashi_aburayama	location/japan/fukuoka/fukuoka/jonan/oaza-higashi-aburayama	90	324	t		2026-07-08 09:54:48.676+00	2026-06-13 08:18:11.849+00	district	5
353	{"en": "Minami Katae", "ja": "南片江", "ko": "미나미카타에"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_minami_katae	location/japan/fukuoka/fukuoka/jonan/minami-katae	90	326	t		2026-07-08 09:54:48.681+00	2026-06-13 08:18:11.857+00	district	5
354	{"en": "Yusentei", "ja": "友泉亭", "ko": "유센테이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_yusentei	location/japan/fukuoka/fukuoka/jonan/yusentei	90	327	t		2026-07-08 09:54:48.692+00	2026-06-13 08:18:11.861+00	district	5
355	{"en": "Akebono", "ja": "曙", "ko": "아케보노"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_akebono	location/japan/fukuoka/fukuoka/sawara/akebono	91	329	t		2026-07-08 09:54:48.701+00	2026-06-13 08:18:11.863+00	district	5
356	{"en": "Arae", "ja": "荒江", "ko": "아라에"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_arae	location/japan/fukuoka/fukuoka/sawara/arae	91	330	t		2026-07-08 09:54:48.71+00	2026-06-13 08:18:11.866+00	district	5
357	{"en": "Arita", "ja": "有田", "ko": "아리타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_arita	location/japan/fukuoka/fukuoka/sawara/arita	91	331	t		2026-07-08 09:54:48.714+00	2026-06-13 08:18:11.869+00	district	5
359	{"en": "Iikura", "ja": "飯倉", "ko": "이이쿠라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_iikura	location/japan/fukuoka/fukuoka/sawara/iikura	91	333	t		2026-07-08 09:54:48.72+00	2026-06-13 08:18:11.876+00	district	5
360	{"en": "Umebayashi", "ja": "梅林", "ko": "우메바야시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_umebayashi	location/japan/fukuoka/fukuoka/sawara/umebayashi	91	334	t		2026-07-08 09:54:48.725+00	2026-06-13 08:18:11.878+00	district	5
361	{"en": "Oaza Umebayashi", "ja": "大字梅林", "ko": "오아자 우메바야시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_umebayashi	location/japan/fukuoka/fukuoka/sawara/oaza-umebayashi	91	335	t		2026-07-08 09:54:48.729+00	2026-06-13 08:18:11.88+00	district	5
362	{"en": "Kamo", "ja": "賀茂", "ko": "가모"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_kamo	location/japan/fukuoka/fukuoka/sawara/kamo	91	336	t		2026-07-08 09:54:48.733+00	2026-06-13 08:18:11.883+00	district	5
363	{"en": "Kotabe", "ja": "小田部", "ko": "고타베"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_kotabe	location/japan/fukuoka/fukuoka/sawara/kotabe	91	337	t		2026-07-08 09:54:48.744+00	2026-06-13 08:18:11.885+00	district	5
364	{"en": "Shika", "ja": "四箇", "ko": "시카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_shika	location/japan/fukuoka/fukuoka/sawara/shika	91	338	t		2026-07-08 09:54:48.762+00	2026-06-13 08:18:11.887+00	district	5
365	{"en": "Shikata Danchi", "ja": "四箇田団地", "ko": "시카타 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_shikata_danchi	location/japan/fukuoka/fukuoka/sawara/shikata-danchi	91	339	t		2026-07-08 09:54:48.769+00	2026-06-13 08:18:11.889+00	district	5
366	{"en": "Shigedome", "ja": "重留", "ko": "시게도메"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_shigedome	location/japan/fukuoka/fukuoka/sawara/shigedome	91	340	t		2026-07-08 09:54:48.773+00	2026-06-13 08:18:11.891+00	district	5
367	{"en": "Josei", "ja": "城西", "ko": "조세이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_josei	location/japan/fukuoka/fukuoka/sawara/josei	91	341	t		2026-07-08 09:54:48.78+00	2026-06-13 08:18:11.893+00	district	5
368	{"en": "Shodai", "ja": "昭代", "ko": "쇼다이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_shodai	location/japan/fukuoka/fukuoka/sawara/shodai	91	342	t		2026-07-08 09:54:48.787+00	2026-06-13 08:18:11.895+00	district	5
369	{"en": "Jiromaru", "ja": "次郎丸", "ko": "지로마루"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_jiromaru	location/japan/fukuoka/fukuoka/sawara/jiromaru	91	343	t		2026-07-08 09:54:48.793+00	2026-06-13 08:18:11.896+00	district	5
370	{"en": "Sohara", "ja": "祖原", "ko": "소하라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_sohara	location/japan/fukuoka/fukuoka/sawara/sohara	91	344	t		2026-07-08 09:54:48.8+00	2026-06-13 08:18:11.898+00	district	5
371	{"en": "Takatori", "ja": "高取", "ko": "다카토리"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_takatori	location/japan/fukuoka/fukuoka/sawara/takatori	91	345	t		2026-07-08 09:54:48.806+00	2026-06-13 08:18:11.901+00	district	5
372	{"en": "Taguma", "ja": "田隈", "ko": "다구마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_taguma	location/japan/fukuoka/fukuoka/sawara/taguma	91	346	t		2026-07-08 09:54:48.815+00	2026-06-13 08:18:11.903+00	district	5
373	{"en": "Tamura", "ja": "田村", "ko": "다무라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_tamura	location/japan/fukuoka/fukuoka/sawara/tamura	91	347	t		2026-07-08 09:54:48.827+00	2026-06-13 08:18:11.905+00	district	5
374	{"en": "Nishiirube", "ja": "西入部", "ko": "니시이루베"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_nishiirube	location/japan/fukuoka/fukuoka/sawara/nishiirube	91	348	t		2026-07-08 09:54:48.836+00	2026-06-13 08:18:11.906+00	district	5
375	{"en": "Nishijin", "ja": "西新", "ko": "니시진"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_nishijin	location/japan/fukuoka/fukuoka/sawara/nishijin	91	349	t		2026-07-08 09:54:48.842+00	2026-06-13 08:18:11.908+00	district	5
376	{"en": "Noke", "ja": "野芥", "ko": "노케"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_noke	location/japan/fukuoka/fukuoka/sawara/noke	91	350	t		2026-07-08 09:54:48.847+00	2026-06-13 08:18:11.91+00	district	5
379	{"en": "Hara", "ja": "原", "ko": "하라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_hara	location/japan/fukuoka/fukuoka/sawara/hara	91	353	t		2026-07-08 09:54:48.86+00	2026-06-13 08:18:11.915+00	district	5
381	{"en": "Fujisaki", "ja": "藤崎", "ko": "후지사키"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_fujisaki	location/japan/fukuoka/fukuoka/sawara/fujisaki	91	355	t		2026-07-08 09:54:48.867+00	2026-06-13 08:18:11.923+00	district	5
382	{"en": "Hoshiguma", "ja": "干隈", "ko": "호시구마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_hoshiguma	location/japan/fukuoka/fukuoka/sawara/hoshiguma	91	356	t		2026-07-08 09:54:48.87+00	2026-06-13 08:18:11.926+00	district	5
385	{"en": "Minamisho", "ja": "南庄", "ko": "미나미쇼"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_minamisho	location/japan/fukuoka/fukuoka/sawara/minamisho	91	359	t		2026-07-08 09:54:48.883+00	2026-06-13 08:18:11.932+00	district	5
386	{"en": "Murozumi Danchi", "ja": "室住団地", "ko": "무로즈미 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_murozumi_danchi	location/japan/fukuoka/fukuoka/sawara/murozumi-danchi	91	360	t		2026-07-08 09:54:48.886+00	2026-06-13 08:18:11.933+00	district	5
387	{"en": "Muromi", "ja": "室見", "ko": "무로미"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_muromi	location/japan/fukuoka/fukuoka/sawara/muromi	91	361	t		2026-07-08 09:54:48.889+00	2026-06-13 08:18:11.935+00	district	5
388	{"en": "Momochi", "ja": "百道", "ko": "모모치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_momochi	location/japan/fukuoka/fukuoka/sawara/momochi	91	362	t		2026-07-08 09:54:48.892+00	2026-06-13 08:18:11.937+00	district	5
389	{"en": "Momochihama", "ja": "百道浜", "ko": "모모치하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_momochihama	location/japan/fukuoka/fukuoka/sawara/momochihama	91	363	t		2026-07-08 09:54:48.894+00	2026-06-13 08:18:11.939+00	district	5
390	{"en": "Yayoi", "ja": "弥生", "ko": "야요이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_yayoi	location/japan/fukuoka/fukuoka/sawara/yayoi	91	364	t		2026-07-08 09:54:48.897+00	2026-06-13 08:18:11.94+00	district	5
391	{"en": "Uchino", "ja": "内野", "ko": "우치노"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_uchino	location/japan/fukuoka/fukuoka/sawara/uchino	91	365	t		2026-07-08 09:54:48.899+00	2026-06-13 08:18:11.942+00	district	5
392	{"en": "Oaza Iiba", "ja": "大字飯場", "ko": "오아자 이이바"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_iiba	location/japan/fukuoka/fukuoka/sawara/oaza-iiba	91	366	t		2026-07-08 09:54:48.902+00	2026-06-13 08:18:11.944+00	district	5
393	{"en": "Oaza Ishigama", "ja": "大字石釜", "ko": "오아자 이시가마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_ishigama	location/japan/fukuoka/fukuoka/sawara/oaza-ishigama	91	367	t		2026-07-08 09:54:48.905+00	2026-06-13 08:18:11.945+00	district	5
394	{"en": "Oaza Itaya", "ja": "大字板屋", "ko": "오아자 이타야"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_itaya	location/japan/fukuoka/fukuoka/sawara/oaza-itaya	91	368	t		2026-07-08 09:54:48.907+00	2026-06-13 08:18:11.947+00	district	5
395	{"en": "Oaza Uchino", "ja": "大字内野", "ko": "오아자 우치노"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_uchino	location/japan/fukuoka/fukuoka/sawara/oaza-uchino	91	369	t		2026-07-08 09:54:48.91+00	2026-06-13 08:18:11.949+00	district	5
396	{"en": "Oaza Okasagi", "ja": "大字小笠木", "ko": "오아자 오카사기"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_okasagi	location/japan/fukuoka/fukuoka/sawara/oaza-okasagi	91	370	t		2026-07-08 09:54:48.912+00	2026-06-13 08:18:11.951+00	district	5
397	{"en": "Sawara", "ja": "早良", "ko": "사와라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_sawara	location/japan/fukuoka/fukuoka/sawara/sawara	91	371	t		2026-07-08 09:54:48.915+00	2026-06-13 08:18:11.953+00	district	5
399	{"en": "Oaza Shigedome", "ja": "大字重留", "ko": "오아자 시게도메"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_shigedome	location/japan/fukuoka/fukuoka/sawara/oaza-shigedome	91	373	t		2026-07-08 09:54:48.92+00	2026-06-13 08:18:11.956+00	district	5
400	{"en": "Oaza Nishi", "ja": "大字西", "ko": "오아자 니시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_nishi	location/japan/fukuoka/fukuoka/sawara/oaza-nishi	91	374	t		2026-07-08 09:54:48.922+00	2026-06-13 08:18:11.958+00	district	5
402	{"en": "Higashiirube", "ja": "東入部", "ko": "히가시이루베"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_higashiirube	location/japan/fukuoka/fukuoka/sawara/higashiirube	91	376	t		2026-07-08 09:54:48.928+00	2026-06-13 08:18:11.962+00	district	5
403	{"en": "Oaza Higashiirube", "ja": "大字東入部", "ko": "오아자 히가시이루베"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_higashiirube	location/japan/fukuoka/fukuoka/sawara/oaza-higashiirube	91	377	t		2026-07-08 09:54:48.93+00	2026-06-13 08:18:11.964+00	district	5
404	{"en": "Oaza Magarifuchi", "ja": "大字曲渕", "ko": "오아자 마가리후치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_magarifuchi	location/japan/fukuoka/fukuoka/sawara/oaza-magarifuchi	91	378	t		2026-07-08 09:54:48.932+00	2026-06-13 08:18:11.966+00	district	5
405	{"en": "Wakiyama", "ja": "脇山", "ko": "와키야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_wakiyama	location/japan/fukuoka/fukuoka/sawara/wakiyama	91	379	t		2026-07-08 09:54:48.935+00	2026-06-13 08:18:11.967+00	district	5
406	{"en": "Oaza Wakiyama", "ja": "大字脇山", "ko": "오아자 와키야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_wakiyama	location/japan/fukuoka/fukuoka/sawara/oaza-wakiyama	91	380	t		2026-07-08 09:54:48.937+00	2026-06-13 08:18:11.969+00	district	5
407	{"en": "Atago", "ja": "愛宕", "ko": "아타고"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_atago	location/japan/fukuoka/fukuoka/nishi/atago	92	382	t		2026-07-08 09:54:48.94+00	2026-06-13 08:18:11.971+00	district	5
408	{"en": "Atagohama", "ja": "愛宕浜", "ko": "아타고하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_atagohama	location/japan/fukuoka/fukuoka/nishi/atagohama	92	383	t		2026-07-08 09:54:48.944+00	2026-06-13 08:18:11.973+00	district	5
409	{"en": "Atagominami", "ja": "愛宕南", "ko": "아타고미나미"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_atagominami	location/japan/fukuoka/fukuoka/nishi/atagominami	92	384	t		2026-07-08 09:54:48.948+00	2026-06-13 08:18:11.975+00	district	5
410	{"en": "Iki Danchi", "ja": "壱岐団地", "ko": "이키 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_iki_danchi	location/japan/fukuoka/fukuoka/nishi/iki-danchi	92	385	t		2026-07-08 09:54:48.952+00	2026-06-13 08:18:11.977+00	district	5
411	{"en": "Ikinomatsubara", "ja": "生の松原", "ko": "이키노마쓰바라"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_ikinomatsubara	location/japan/fukuoka/fukuoka/nishi/ikinomatsubara	92	386	t		2026-07-08 09:54:48.956+00	2026-06-13 08:18:11.98+00	district	5
413	{"en": "Ishimaru", "ja": "石丸", "ko": "이시마루"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_ishimaru	location/japan/fukuoka/fukuoka/nishi/ishimaru	92	388	t		2026-07-08 09:54:48.961+00	2026-06-13 08:18:11.984+00	district	5
414	{"en": "Uchihama", "ja": "内浜", "ko": "우치하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_uchihama	location/japan/fukuoka/fukuoka/nishi/uchihama	92	389	t		2026-07-08 09:54:48.963+00	2026-06-13 08:18:11.986+00	district	5
415	{"en": "Omachi Danchi", "ja": "大町団地", "ko": "오마치 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_omachi_danchi	location/japan/fukuoka/fukuoka/nishi/omachi-danchi	92	390	t		2026-07-08 09:54:48.966+00	2026-06-13 08:18:11.988+00	district	5
416	{"en": "Odo", "ja": "小戸", "ko": "오도"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_odo	location/japan/fukuoka/fukuoka/nishi/odo	92	391	t		2026-07-08 09:54:48.968+00	2026-06-13 08:18:11.99+00	district	5
418	{"en": "Shimoyamato", "ja": "下山門", "ko": "시모야마토"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_shimoyamato	location/japan/fukuoka/fukuoka/nishi/shimoyamato	92	393	t		2026-07-08 09:54:48.973+00	2026-06-13 08:18:11.993+00	district	5
419	{"en": "Shimoyamato Danchi", "ja": "下山門団地", "ko": "시모야마토 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_shimoyamato_danchi	location/japan/fukuoka/fukuoka/nishi/shimoyamato-danchi	92	394	t		2026-07-08 09:54:48.976+00	2026-06-13 08:18:11.995+00	district	5
420	{"en": "Jurokugawa Danchi", "ja": "十郎川団地", "ko": "주로쿠가와 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_jurokugawa_danchi	location/japan/fukuoka/fukuoka/nishi/jurokugawa-danchi	92	395	t		2026-07-08 09:54:48.978+00	2026-06-13 08:18:11.997+00	district	5
421	{"en": "Jurokucho", "ja": "拾六町", "ko": "주로쿠초"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_jurokucho	location/japan/fukuoka/fukuoka/nishi/jurokucho	92	396	t		2026-07-08 09:54:48.981+00	2026-06-13 08:18:11.998+00	district	5
422	{"en": "Jurokucho Danchi", "ja": "拾六町団地", "ko": "주로쿠초 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_jurokucho_danchi	location/japan/fukuoka/fukuoka/nishi/jurokucho-danchi	92	397	t		2026-07-08 09:54:48.984+00	2026-06-13 08:18:12.001+00	district	5
423	{"en": "Jonoharu Danchi", "ja": "城の原団地", "ko": "조노하루 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_jonoharu_danchi	location/japan/fukuoka/fukuoka/nishi/jonoharu-danchi	92	398	t		2026-07-08 09:54:48.986+00	2026-06-13 08:18:12.003+00	district	5
424	{"en": "Togire", "ja": "戸切", "ko": "도기레"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_togire	location/japan/fukuoka/fukuoka/nishi/togire	92	399	t		2026-07-08 09:54:48.99+00	2026-06-13 08:18:12.005+00	district	5
425	{"en": "Toyohama", "ja": "豊浜", "ko": "도요하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_toyohama	location/japan/fukuoka/fukuoka/nishi/toyohama	92	400	t		2026-07-08 09:54:48.992+00	2026-06-13 08:18:12.007+00	district	5
426	{"en": "Nishinooka", "ja": "西の丘", "ko": "니시노오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_nishinooka	location/japan/fukuoka/fukuoka/nishi/nishinooka	92	401	t		2026-07-08 09:54:48.995+00	2026-06-13 08:18:12.008+00	district	5
427	{"en": "Nokata", "ja": "野方", "ko": "노카타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_nokata	location/japan/fukuoka/fukuoka/nishi/nokata	92	402	t		2026-07-08 09:54:48.997+00	2026-06-13 08:18:12.01+00	district	5
428	{"en": "Noko", "ja": "能古", "ko": "노코"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_noko	location/japan/fukuoka/fukuoka/nishi/noko	92	403	t		2026-07-08 09:54:48.999+00	2026-06-13 08:18:12.012+00	district	5
429	{"en": "Hashimoto", "ja": "橋本", "ko": "하시모토"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_hashimoto	location/japan/fukuoka/fukuoka/nishi/hashimoto	92	404	t		2026-07-08 09:54:49.002+00	2026-06-13 08:18:12.013+00	district	5
430	{"en": "Fukushige", "ja": "福重", "ko": "후쿠시게"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_fukushige	location/japan/fukuoka/fukuoka/nishi/fukushige	92	405	t		2026-07-08 09:54:49.013+00	2026-06-13 08:18:12.015+00	district	5
432	{"en": "Muromigaoka", "ja": "室見が丘", "ko": "무로미가오카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_muromigaoka	location/japan/fukuoka/fukuoka/nishi/muromigaoka	92	407	t		2026-07-08 09:54:49.019+00	2026-06-13 08:18:12.019+00	district	5
433	{"en": "Meinohama", "ja": "姪浜", "ko": "메이노하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_meinohama	location/japan/fukuoka/fukuoka/nishi/meinohama	92	408	t		2026-07-08 09:54:49.021+00	2026-06-13 08:18:12.021+00	district	5
435	{"en": "Izumi", "ja": "泉", "ko": "이즈미"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_izumi	location/japan/fukuoka/fukuoka/nishi/izumi	92	410	t		2026-07-08 09:54:49.026+00	2026-06-13 08:18:12.025+00	district	5
436	{"en": "Imajuku", "ja": "今宿", "ko": "이마주쿠"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_imajuku	location/japan/fukuoka/fukuoka/nishi/imajuku	92	411	t		2026-07-08 09:54:49.029+00	2026-06-13 08:18:12.027+00	district	5
437	{"en": "Imajuku Eki Mae", "ja": "今宿駅前", "ko": "이마주쿠역 앞"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_imajuku_ekimae	location/japan/fukuoka/fukuoka/nishi/imajuku-ekimae	92	412	t		2026-07-08 09:54:49.031+00	2026-06-13 08:18:12.028+00	district	5
438	{"en": "Imajuku Higashi", "ja": "今宿東", "ko": "이마주쿠히가시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_imajuku_higashi	location/japan/fukuoka/fukuoka/nishi/imajuku-higashi	92	413	t		2026-07-08 09:54:49.035+00	2026-06-13 08:18:12.031+00	district	5
439	{"en": "Imajuku Nishi", "ja": "今宿西", "ko": "이마주쿠니시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_imajuku_nishi	location/japan/fukuoka/fukuoka/nishi/imajuku-nishi	92	414	t		2026-07-08 09:54:49.039+00	2026-06-13 08:18:12.033+00	district	5
440	{"en": "Imazu", "ja": "今津", "ko": "이마즈"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_imazu	location/japan/fukuoka/fukuoka/nishi/imazu	92	415	t		2026-07-08 09:54:49.043+00	2026-06-13 08:18:12.035+00	district	5
441	{"en": "Kitabaru", "ja": "北原", "ko": "기타바루"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_kitabaru	location/japan/fukuoka/fukuoka/nishi/kitabaru	92	416	t		2026-07-08 09:54:49.046+00	2026-06-13 08:18:12.037+00	district	5
109	{"en": "Shiohama", "ja": "塩浜", "ko": "시오하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_shiohama	location/japan/fukuoka/fukuoka/higashi/shiohama	86	78	t		2026-07-08 09:54:46.8+00	2026-06-13 08:18:11.34+00	district	5
139	{"en": "Mizutani", "ja": "水谷", "ko": "미즈타니"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_mizutani	location/japan/fukuoka/fukuoka/higashi/mizutani	86	108	t		2026-07-08 09:54:47.048+00	2026-06-13 08:18:11.394+00	district	5
169	{"en": "Sanchiku", "ja": "三筑", "ko": "산치쿠"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_sanchiku	location/japan/fukuoka/fukuoka/hakata/sanchiku	87	139	t		2026-07-08 09:54:47.411+00	2026-06-13 08:18:11.454+00	district	5
198	{"en": "Hakataeki Higashi", "ja": "博多駅東", "ko": "하카타역 동쪽"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_hakataeki_higashi	location/japan/fukuoka/fukuoka/hakata/hakataeki-higashi	87	168	t		2026-07-08 09:54:47.584+00	2026-06-13 08:18:11.506+00	district	5
210	{"en": "Higashihirao Koen", "ja": "東平尾公園", "ko": "히가시히라오 공원"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_higashihirao_koen	location/japan/fukuoka/fukuoka/hakata/higashihirao-koen	87	180	t		2026-07-08 09:54:47.633+00	2026-06-13 08:18:11.528+00	district	5
228	{"en": "Imagawa", "ja": "今川", "ko": "이마가와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_imagawa	location/japan/fukuoka/fukuoka/chuo/imagawa	88	199	t		2026-07-08 09:54:47.723+00	2026-06-13 08:18:11.558+00	district	5
257	{"en": "Nishikoen", "ja": "西公園", "ko": "니시공원"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_nishikoen	location/japan/fukuoka/fukuoka/chuo/nishikoen	88	228	t		2026-07-08 09:54:47.95+00	2026-06-13 08:18:11.626+00	district	5
260	{"en": "Baikoen Danchi", "ja": "梅光園団地", "ko": "바이코엔 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_baikoen_danchi	location/japan/fukuoka/fukuoka/chuo/baikoen-danchi	88	231	t		2026-07-08 09:54:47.963+00	2026-06-13 08:18:11.631+00	district	5
267	{"en": "Furukogarasumachi", "ja": "古小烏町", "ko": "후루코가라스마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_furukogarasumachi	location/japan/fukuoka/fukuoka/chuo/furukogarasumachi	88	238	t		2026-07-08 09:54:48.003+00	2026-06-13 08:18:11.643+00	district	5
291	{"en": "Taiheiji", "ja": "大平寺", "ko": "다이헤이지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_taiheiji	location/japan/fukuoka/fukuoka/minami/taiheiji	89	263	t		2026-07-08 09:54:48.119+00	2026-06-13 08:18:11.689+00	district	5
303	{"en": "Nishinagazumi", "ja": "西長住", "ko": "니시나가즈미"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_nishinagazumi	location/japan/fukuoka/fukuoka/minami/nishinagazumi	89	275	t		2026-07-08 09:54:48.177+00	2026-06-13 08:18:11.71+00	district	5
322	{"en": "Rouji", "ja": "老司", "ko": "로지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_rouji	location/japan/fukuoka/fukuoka/minami/rouji	89	294	t		2026-07-08 09:54:48.312+00	2026-06-13 08:18:11.744+00	district	5
444	{"en": "Saito", "ja": "西都", "ko": "사이토"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_saito	location/japan/fukuoka/fukuoka/nishi/saito	92	419	t		2026-07-08 09:54:49.054+00	2026-06-13 08:18:12.043+00	district	5
445	{"en": "Susenji", "ja": "周船寺", "ko": "스센지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_susenji	location/japan/fukuoka/fukuoka/nishi/susenji	92	420	t		2026-07-08 09:54:49.057+00	2026-06-13 08:18:12.044+00	district	5
446	{"en": "Tajiri", "ja": "田尻", "ko": "다지리"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_tajiri	location/japan/fukuoka/fukuoka/nishi/tajiri	92	421	t		2026-07-08 09:54:49.059+00	2026-06-13 08:18:12.046+00	district	5
447	{"en": "Tajiri Higashi", "ja": "田尻東", "ko": "다지리히가시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_tajiri_higashi	location/japan/fukuoka/fukuoka/nishi/tajiri-higashi	92	422	t		2026-07-08 09:54:49.062+00	2026-06-13 08:18:12.049+00	district	5
448	{"en": "Tokunaga Kita", "ja": "徳永北", "ko": "도쿠나가키타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_tokunaga_kita	location/japan/fukuoka/fukuoka/nishi/tokunaga-kita	92	423	t		2026-07-08 09:54:49.064+00	2026-06-13 08:18:12.051+00	district	5
449	{"en": "Taromaru", "ja": "太郎丸", "ko": "다로마루"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_taromaru	location/japan/fukuoka/fukuoka/nishi/taromaru	92	424	t		2026-07-08 09:54:49.067+00	2026-06-13 08:18:12.055+00	district	5
450	{"en": "Fujimi", "ja": "富士見", "ko": "후지미"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_fujimi	location/japan/fukuoka/fukuoka/nishi/fujimi	92	425	t		2026-07-08 09:54:49.07+00	2026-06-13 08:18:12.06+00	district	5
451	{"en": "Myobaru Kita", "ja": "女原北", "ko": "묘바루키타"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_myobaru_kita	location/japan/fukuoka/fukuoka/nishi/myobaru-kita	92	426	t		2026-07-08 09:54:49.072+00	2026-06-13 08:18:12.065+00	district	5
452	{"en": "Marukawa", "ja": "丸川", "ko": "마루카와"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_marukawa	location/japan/fukuoka/fukuoka/nishi/marukawa	92	427	t		2026-07-08 09:54:49.075+00	2026-06-13 08:18:12.076+00	district	5
453	{"en": "Motohama", "ja": "元浜", "ko": "모토하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_motohama	location/japan/fukuoka/fukuoka/nishi/motohama	92	428	t		2026-07-08 09:54:49.077+00	2026-06-13 08:18:12.08+00	district	5
454	{"en": "Yokohama", "ja": "横浜", "ko": "요코하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_yokohama	location/japan/fukuoka/fukuoka/nishi/yokohama	92	429	t		2026-07-08 09:54:49.079+00	2026-06-13 08:18:12.087+00	district	5
352	{"en": "Matsuyama", "ja": "松山", "ko": "마쓰야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_matsuyama	location/japan/fukuoka/fukuoka/jonan/matsuyama	90	325	t		2026-07-08 09:54:48.679+00	2026-06-13 08:18:11.852+00	district	5
383	{"en": "Hoshinohara Danchi", "ja": "星の原団地", "ko": "호시노하라 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_hoshinohara_danchi	location/japan/fukuoka/fukuoka/sawara/hoshinohara-danchi	91	357	t		2026-07-08 09:54:48.873+00	2026-06-13 08:18:11.928+00	district	5
412	{"en": "Ikimatsudai", "ja": "生松台", "ko": "이키마쓰다이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_ikimatsudai	location/japan/fukuoka/fukuoka/nishi/ikimatsudai	92	387	t		2026-07-08 09:54:48.958+00	2026-06-13 08:18:11.982+00	district	5
431	{"en": "Fukushige Danchi", "ja": "福重団地", "ko": "후쿠시게 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_fukushige_danchi	location/japan/fukuoka/fukuoka/nishi/fukushige-danchi	92	406	t		2026-07-08 09:54:49.016+00	2026-06-13 08:18:12.017+00	district	5
442	{"en": "Gakuen Dori", "ja": "学園通", "ko": "가쿠엔도리"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_gakuen_dori	location/japan/fukuoka/fukuoka/nishi/gakuen-dori	92	417	t		2026-07-08 09:54:49.049+00	2026-06-13 08:18:12.039+00	district	5
97	{"en": "Kashii Eki Higashi", "ja": "香椎駅東", "ko": "가시이역 동쪽"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_kashii_ekihigashi	location/japan/fukuoka/fukuoka/higashi/kashii-ekihigashi	86	66	t		2026-07-08 09:54:46.678+00	2026-06-13 08:18:11.32+00	district	5
107	{"en": "Goguchimachi", "ja": "郷口町", "ko": "고구치마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_goguchimachi	location/japan/fukuoka/fukuoka/higashi/goguchimachi	86	76	t		2026-07-08 09:54:46.776+00	2026-06-13 08:18:11.337+00	district	5
112	{"en": "Shirohama Danchi", "ja": "城浜団地", "ko": "시로하마 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_shirohama_danchi	location/japan/fukuoka/fukuoka/higashi/shirohama-danchi	86	81	t		2026-07-08 09:54:46.819+00	2026-06-13 08:18:11.345+00	district	5
129	{"en": "Higashihama", "ja": "東浜", "ko": "히가시하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_higashihama	location/japan/fukuoka/fukuoka/higashi/higashihama	86	98	t		2026-07-08 09:54:46.976+00	2026-06-13 08:18:11.376+00	district	5
142	{"en": "Minato Kashii", "ja": "みなと香椎", "ko": "미나토 가시이"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_higashi_minato_kashii	location/japan/fukuoka/fukuoka/higashi/minato-kashii	86	111	t		2026-07-08 09:54:47.077+00	2026-06-13 08:18:11.4+00	district	5
156	{"en": "Okihamamachi", "ja": "沖浜町", "ko": "오키하마마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_okihamamachi	location/japan/fukuoka/fukuoka/hakata/okihamamachi	87	126	t		2026-07-08 09:54:47.27+00	2026-06-13 08:18:11.431+00	district	5
173	{"en": "Shimogofukumachi", "ja": "下呉服町", "ko": "시모고후쿠마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_shimogofukumachi	location/japan/fukuoka/fukuoka/hakata/shimogofukumachi	87	143	t		2026-07-08 09:54:47.466+00	2026-06-13 08:18:11.463+00	district	5
191	{"en": "Nakagofukumachi", "ja": "中呉服町", "ko": "나카고후쿠마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_nakagofukumachi	location/japan/fukuoka/fukuoka/hakata/nakagofukumachi	87	161	t		2026-07-08 09:54:47.547+00	2026-06-13 08:18:11.494+00	district	5
199	{"en": "Hakataeki Mae", "ja": "博多駅前", "ko": "하카타역 앞"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_hakataeki_mae	location/japan/fukuoka/fukuoka/hakata/hakataeki-mae	87	169	t		2026-07-08 09:54:47.587+00	2026-06-13 08:18:11.509+00	district	5
217	{"en": "Yutaka", "ja": "豊", "ko": "유타카"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_hakata_yutaka	location/japan/fukuoka/fukuoka/hakata/yutaka	87	187	t		2026-07-08 09:54:47.658+00	2026-06-13 08:18:11.54+00	district	5
231	{"en": "Ohori Park", "ja": "大濠公園", "ko": "오호리 공원"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_ohori_park	location/japan/fukuoka/fukuoka/chuo/ohori-park	88	202	t		2026-07-08 09:54:47.738+00	2026-06-13 08:18:11.563+00	district	5
243	{"en": "Jigyohama", "ja": "地行浜", "ko": "지교하마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_jigyohama	location/japan/fukuoka/fukuoka/chuo/jigyohama	88	214	t		2026-07-08 09:54:47.785+00	2026-06-13 08:18:11.586+00	district	5
258	{"en": "Nishinakasu", "ja": "西中洲", "ko": "니시나카스"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_nishinakasu	location/japan/fukuoka/fukuoka/chuo/nishinakasu	88	229	t		2026-07-08 09:54:47.954+00	2026-06-13 08:18:11.628+00	district	5
261	{"en": "Haruyoshi", "ja": "春吉", "ko": "하루요시"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_haruyoshi	location/japan/fukuoka/fukuoka/chuo/haruyoshi	88	232	t		2026-07-08 09:54:47.967+00	2026-06-13 08:18:11.633+00	district	5
275	{"en": "Watanabedori", "ja": "渡辺通", "ko": "와타나베도리"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_chuo_watanabedori	location/japan/fukuoka/fukuoka/chuo/watanabedori	88	246	t		2026-07-08 09:54:48.052+00	2026-06-13 08:18:11.659+00	district	5
292	{"en": "Taga", "ja": "多賀", "ko": "다가"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_taga	location/japan/fukuoka/fukuoka/minami/taga	89	264	t		2026-07-08 09:54:48.123+00	2026-06-13 08:18:11.691+00	district	5
307	{"en": "Hibaru", "ja": "桧原", "ko": "히바루"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_hibaru	location/japan/fukuoka/fukuoka/minami/hibaru	89	279	t		2026-07-08 09:54:48.196+00	2026-06-13 08:18:11.717+00	district	5
321	{"en": "Yokoteminamimachi", "ja": "横手南町", "ko": "요코테미나미마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_minami_yokoteminamimachi	location/japan/fukuoka/fukuoka/minami/yokoteminamimachi	89	293	t		2026-07-08 09:54:48.299+00	2026-06-13 08:18:11.743+00	district	5
327	{"en": "Arae Danchi", "ja": "荒江団地", "ko": "아라에 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_arae_danchi	location/japan/fukuoka/fukuoka/jonan/arae-danchi	90	300	t		2026-07-08 09:54:48.382+00	2026-06-13 08:18:11.755+00	district	5
345	{"en": "Nishikatae", "ja": "西片江", "ko": "니시카타에"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_jonan_nishikatae	location/japan/fukuoka/fukuoka/jonan/nishikatae	90	318	t		2026-07-08 09:54:48.66+00	2026-06-13 08:18:11.81+00	district	5
358	{"en": "Arita Danchi", "ja": "有田団地", "ko": "아리타 단지"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_arita_danchi	location/japan/fukuoka/fukuoka/sawara/arita-danchi	91	332	t		2026-07-08 09:54:48.717+00	2026-06-13 08:18:11.872+00	district	5
377	{"en": "Oaza Nishiaburayama", "ja": "大字西油山", "ko": "오아자 니시아부라야마"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_nishiaburayama	location/japan/fukuoka/fukuoka/sawara/oaza-nishiaburayama	91	351	t		2026-07-08 09:54:48.851+00	2026-06-13 08:18:11.912+00	district	5
378	{"en": "Oaza Noke", "ja": "大字野芥", "ko": "오아자 노케"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_noke	location/japan/fukuoka/fukuoka/sawara/oaza-noke	91	352	t		2026-07-08 09:54:48.856+00	2026-06-13 08:18:11.913+00	district	5
384	{"en": "Oaza Hashimoto", "ja": "大字橋本", "ko": "오아자 하시모토"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_hashimoto	location/japan/fukuoka/fukuoka/sawara/oaza-hashimoto	91	358	t		2026-07-08 09:54:48.877+00	2026-06-13 08:18:11.93+00	district	5
398	{"en": "Oaza Shiiba", "ja": "大字椎原", "ko": "오아자 시이바"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_sawara_oaza_shiiba	location/japan/fukuoka/fukuoka/sawara/oaza-shiiba	91	372	t		2026-07-08 09:54:48.917+00	2026-06-13 08:18:11.955+00	district	5
417	{"en": "Kamiyamato", "ja": "上山門", "ko": "가미야마토"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_kamiyamato	location/japan/fukuoka/fukuoka/nishi/kamiyamato	92	392	t		2026-07-08 09:54:48.971+00	2026-06-13 08:18:11.991+00	district	5
434	{"en": "Meinohama Eki Minami", "ja": "姪浜駅南", "ko": "메이노하마역 남쪽"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_meinohama_ekiminami	location/japan/fukuoka/fukuoka/nishi/meinohama-ekiminami	92	409	t		2026-07-08 09:54:49.024+00	2026-06-13 08:18:12.023+00	district	5
443	{"en": "Kyudai Shinmachi", "ja": "九大新町", "ko": "규다이 신마치"}	{"en": "", "ja": "", "ko": ""}	location_japan_fukuoka_fukuoka_nishi_kyudai_shinmachi	location/japan/fukuoka/fukuoka/nishi/kyudai-shinmachi	92	418	t		2026-07-08 09:54:49.052+00	2026-06-13 08:18:12.04+00	district	5
\.


--
-- Name: location_categories_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.location_categories_id_seq', 454, true);


--
-- Name: location_categories location_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.location_categories
    ADD CONSTRAINT location_categories_pkey PRIMARY KEY (id);


--
-- Name: location_categories_created_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX location_categories_created_at_idx ON public.location_categories USING btree (created_at);


--
-- Name: location_categories_full_path_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX location_categories_full_path_idx ON public.location_categories USING btree (full_path);


--
-- Name: location_categories_parent_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX location_categories_parent_idx ON public.location_categories USING btree (parent_id);


--
-- Name: location_categories_slug_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX location_categories_slug_idx ON public.location_categories USING btree (slug);


--
-- Name: location_categories_updated_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX location_categories_updated_at_idx ON public.location_categories USING btree (updated_at);


--
-- Name: location_categories location_categories_parent_id_location_categories_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.location_categories
    ADD CONSTRAINT location_categories_parent_id_location_categories_id_fk FOREIGN KEY (parent_id) REFERENCES public.location_categories(id) ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--

\unrestrict eiByDr2xUU1BVlcxMTOcDOmCf63IU3IK4wxh9WFQTyPtVUtXKEy1aJFZuTMXKyV

